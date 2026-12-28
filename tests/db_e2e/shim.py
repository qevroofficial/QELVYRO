"""Browser -> real PostgreSQL bridge for tests.

Requests the pages send to https://mock.supabase.co are answered from a disposable local database,
with the caller's role and user id applied, so RLS and the SECURITY DEFINER checks really run.
This is NOT PostgREST, GoTrue, Storage or Realtime: those still need a real Supabase project.
"""
import base64, json, os, re, subprocess, functools, http.server, socketserver, threading, tempfile, shutil, time
from urllib.parse import urlparse, parse_qsl

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = 'qv_e2e_disposable'
ENV = {**os.environ, 'PGHOST': os.environ.get('PGHOST', '/tmp/pg'), 'PGPORT': os.environ.get('PGPORT', '5433'), 'PGUSER': os.environ.get('PGUSER', 'postgres')}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
NAME = re.compile(r'^[a-z_][a-z0-9_]*$')
MFA_USERS = set()


class DbError(Exception):
    def __init__(self, code, message):
        super().__init__(message); self.code, self.message = code, message


def psql(sql, db=DB):
    r = subprocess.run(['psql', '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-d', db, '-f', '-'], input=sql, capture_output=True, text=True, env=ENV)
    if r.returncode:
        m = re.search(r'ERROR:\s+([0-9A-Z]{5}):\s*(.*)', r.stderr)
        raise DbError(m.group(1) if m else 'XX000', m.group(2) if m else r.stderr.strip())
    return r.stdout.strip()


def lit(v):
    if v is None: return 'null'
    s = v if isinstance(v, str) else json.dumps(v)
    return "'" + s.replace("'", "''") + "'"


def one(sql):
    """Run a query as the database owner (for assertions)."""
    return psql(sql)


def fresh():
    psql(f'drop database if exists {DB};\ncreate database {DB};', 'postgres')
    psql(open(os.path.join(ROOT, 'tests/db/stub_supabase_full.sql')).read())
    mig = os.path.join(ROOT, 'supabase/migrations')
    for f in sorted(os.listdir(mig)):
        psql(open(os.path.join(mig, f)).read())


def as_user(uid, sql):
    role = 'authenticated' if uid else 'anon'
    claims = {'sub': uid or '', 'role': role}
    if uid in MFA_USERS:
        now = int(time.time())
        claims.update({'aal': 'aal2', 'amr': [{'method': 'password', 'timestamp': now}, {'method': 'totp', 'timestamp': now}]})
    return psql(f"set request.jwt.claim.sub = {lit(uid or '')};\nset request.jwt.claims = {lit(json.dumps(claims))};\nset t.uid = {lit(uid or '')};\nset role {role};\n{sql}")


@functools.lru_cache(None)
def fn_meta(name):
    out = psql(f"""select json_build_object('set', proretset, 'ret', prorettype::regtype::text,
      'names', coalesce(to_json((proargnames)[1:pronargs]), '[]'::json),
      'types', (select coalesce(json_agg(format_type(t, null) order by o), '[]'::json) from unnest(proargtypes) with ordinality a(t, o)))
      from pg_proc where pronamespace='public'::regnamespace and proname={lit(name)} limit 1;""")
    return json.loads(out) if out else None


def rpc(uid, name, args):
    meta = fn_meta(name)
    if not NAME.match(name) or not meta: raise DbError('42883', 'function not found: ' + name)
    types = dict(zip(meta['names'], meta['types']))
    parts = []
    for k, v in args.items():
        if k not in types: raise DbError('42883', f'{name} has no parameter {k}')
        t = types[k]
        if v is None: e = f'null::{t}'
        elif t.endswith('[]'): e = f"(select coalesce(array_agg(x), '{{}}')::{t} from jsonb_array_elements_text({lit(json.dumps(v))}::jsonb) x)"
        elif t in ('json', 'jsonb'): e = f'{lit(json.dumps(v))}::{t}'
        elif isinstance(v, bool): e = f'{str(v).lower()}::{t}'
        else: e = f'{lit(str(v))}::{t}'
        parts.append(f'{k} => {e}')
    call = f'public.{name}({", ".join(parts)})'
    if meta['ret'] == 'void': as_user(uid, f'select {call};'); return None
    if meta['set']: return json.loads(as_user(uid, f"select coalesce(jsonb_agg(to_jsonb(t)), '[]') from {call} t;") or '[]')
    out = as_user(uid, f'select to_jsonb({call});')
    return json.loads(out) if out else None


def table(uid, name, query):
    if not NAME.match(name): raise DbError('42P01', 'bad table')
    where, order, limit, offset = [], [], '', ''
    for k, v in query:
        if k == 'select': continue
        if k == 'offset': offset = f' offset {int(v)}'; continue
        if k == 'limit': limit = f' limit {int(v)}'; continue
        if k == 'order':
            for piece in v.split(','):
                col, *mods = piece.split('.')
                if NAME.match(col): order.append(col + (' desc' if 'desc' in mods else ''))
            continue
        op, _, val = v.partition('.')
        ops = {'eq': '=', 'gt': '>', 'gte': '>=', 'neq': '<>'}
        if NAME.match(k) and op in ops: where.append(f'{k} {ops[op]} {lit(val)}')
        elif NAME.match(k) and op == 'in': where.append(f"{k}::text in ({','.join(lit(x.strip(chr(34))) for x in val.strip('()').split(','))})")
    q = f'select * from public.{name}' + (' where ' + ' and '.join(where) if where else '') + (' order by ' + ','.join(order) if order else '') + limit + offset
    return json.loads(as_user(uid, f"select coalesce(jsonb_agg(to_jsonb(t)), '[]') from ({q}) t;") or '[]')


def memberships(uid):
    return json.loads(as_user(uid, """select coalesce(jsonb_agg(jsonb_build_object('role',m.role,'organizations',jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'plan_id',o.plan_id,'created_at',o.created_at)) order by m.created_at), '[]')
      from public.memberships m left join public.organizations o on o.id=m.org_id;"""))


def jwt(uid):
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
    claims = {'sub': uid, 'exp': 4102444800, 'role': 'authenticated'}
    if uid in MFA_USERS:
        now = int(time.time())
        claims.update({'aal': 'aal2', 'amr': [{'method': 'password', 'timestamp': now}, {'method': 'totp', 'timestamp': now}]})
    return b({'alg': 'HS256'}) + '.' + b(claims) + '.sig'


def session(uid, email):
    return {'access_token': jwt(uid), 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 99999999, 'expires_at': 4102444800,
            'user': {'id': uid, 'aud': 'authenticated', 'email': email, 'app_metadata': {}, 'user_metadata': {}}}


def caller(req):
    tok = (req.headers.get('authorization') or '').replace('Bearer ', '')
    try:
        p = tok.split('.')[1]; return json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))['sub']
    except Exception:
        return None


ERRORS = []


def handle(route, req):
    u = urlparse(req.url)
    if req.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    def js(o, s=200): route.fulfill(status=s, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(o))
    uid = caller(req); single = 'pgrst.object' in (req.headers.get('accept') or '')
    try:
        if u.path.startswith('/rest/v1/rpc/'):
            return js(rpc(uid, u.path.rsplit('/', 1)[1], json.loads(req.post_data or '{}')))
        if u.path.startswith('/rest/v1/') and req.method in ('GET', 'HEAD'):
            name = u.path.rsplit('/', 1)[1]
            rows = memberships(uid) if name == 'memberships' and 'organizations' in u.query else table(uid, name, parse_qsl(u.query))
            if single: return js(rows[0]) if rows else js({'code': 'PGRST116', 'message': 'no rows'}, 406)
            return js(rows)
        if u.path == '/auth/v1/user' and uid:
            return js({'id': uid, 'aud': 'authenticated', 'email': psql(f'select email from auth.users where id={lit(uid)};')})
        if u.path == '/auth/v1/logout' and req.method == 'POST':
            return route.fulfill(status=204, headers=CORS)
        ERRORS.append(('unhandled', req.method, u.path)); return js({'message': 'not available in the local test bridge'}, 501)
    except DbError as e:
        ERRORS.append((e.code, u.path.rsplit('/', 1)[1], e.message))
        return js({'code': e.code, 'message': e.message}, 403 if e.code == '42501' else 400)


def serve():
    site = tempfile.mkdtemp(prefix='qv-db-e2e-')
    shutil.copytree(ROOT, site, dirs_exist_ok=True)
    with open(os.path.join(site, 'assets/js/config.js'), 'w') as f:
        f.write("window.QV_CONFIG={SUPABASE_URL:'https://mock.supabase.co',SUPABASE_ANON_KEY:'mockkey',PRODUCT_NAME:'QELVYRO',SUPPORT_EMAIL:'',INVITE_EMAILS:false};\n")
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=site))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/'
