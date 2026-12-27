import os
import json, base64, time, threading, http.server, socketserver, functools, re
from playwright.sync_api import sync_playwright
ORG='11111111-1111-1111-1111-111111111111'; UID='22222222-2222-2222-2222-222222222222'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
socketserver.TCPServer.allow_reuse_address=True
srv=socketserver.TCPServer(('127.0.0.1',8793),functools.partial(H,directory=os.environ.get('QV_E2E_SITE','/tmp/e2e/site'))); threading.Thread(target=srv.serve_forever,daemon=True).start()
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
b64=lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
session={'access_token':b64({'alg':'HS256'})+'.'+b64({'sub':UID,'exp':4102444800})+'.s','refresh_token':'r','token_type':'bearer','expires_in':99999999,'expires_at':4102444800,'user':{'id':UID,'aud':'authenticated','email':'me@test.co','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
counter={'inv':1}; files={}; orders=[]; invoked=[]
store={('meta','settings'):{'collection':'meta','id':'settings','data':{'id':'settings','setupDone':True,'bizType':'shop','bizName':'Seeded Co','currency':'PKR','schemaVersion':3,'brand':'#8B5CF6'},'deleted':False,'updated_at':'2026-01-01T00:00:00.000Z'}}
def handle(route,req):
    u=req.url; m=req.method
    if m=='OPTIONS': return route.fulfill(status=204,headers=CORS)
    def js(o,s=200): route.fulfill(status=s,headers={**CORS,'content-type':'application/json'},body=json.dumps(o))
    single='pgrst.object' in (req.headers.get('accept') or '')
    if '/rest/v1/memberships' in u: return js([{'role':'owner','organizations':{'id':ORG,'name':'Test Co','status':'active','plan_id':'free','created_at':'2026-01-01'}}])
    if '/rest/v1/plans' in u:
        rows=[{'id':'free','name':'Free','max_members':3,'max_records':5000,'sort_order':1,'price_paisa':None,'billing_days':30},{'id':'pro','name':'Pro','max_members':15,'max_records':100000,'sort_order':2,'price_paisa':150000,'billing_days':30}]
        return js({'name':'Free'} if single else rows)
    if '/rest/v1/plan_orders' in u: return js(orders)
    if '/rpc/org_usage' in u: return js({'plan':'Free','plan_id':'free','plan_until':None,'members':1,'max_members':3,'records':2,'max_records':5000})
    if '/rpc/create_plan_order' in u:
        o={'order_id':'33333333-3333-3333-3333-333333333333','txn_ref':'T2026122212000012345','amount_paisa':150000,'plan_name':'Pro'}; return js([o])
    if '/functions/v1/jazzcash-checkout' in u:
        invoked.append(json.loads(req.post_data)); return js({'action':'https://sandbox.example/pay','fields':{'pp_Amount':'150000','pp_SecureHash':'ABC'}})
    if '/rpc/reserve_numbers' in u:
        b=json.loads(req.post_data); k=b['p_kind']; c=counter.get(k,1); c=max(c,b['p_floor']); counter[k]=c+b['p_count']; return js(c)
    if '/rpc/push_records' in u: return js({'applied':len(json.loads(req.post_data)['p_rows']),'rejected':[]})
    if '/rest/v1/records' in u:
        from urllib.parse import urlparse,parse_qs
        q=parse_qs(urlparse(u).query); off=int(q.get('offset',['0'])[0]); lim=int(q.get('limit',['1000'])[0]); return js(list(store.values())[off:off+lim])
    if '/storage/v1/object/list/org-files' in u: return js([{'name':k.split('/',1)[1],'id':'id'+str(i),'created_at':'2026-12-22T10:00:00Z','metadata':{'size':len(v)}} for i,(k,v) in enumerate(files.items())])
    if '/storage/v1/object/sign/org-files' in u: return js({'signedURL':'/object/sign/org-files/x?token=t'})
    if re.search(r'/storage/v1/object/org-files/',u) and m=='POST': files[__import__('urllib.parse').parse.unquote(u.split('/object/org-files/')[1].split('?')[0])]=req.post_data_buffer or b'x'; return js({'Key':'ok'})
    if '/storage/v1/object/org-files' in u and m=='DELETE':
        for k in json.loads(req.post_data)['prefixes']: files.pop(k,None)
        return js([])
    return js({})
with sync_playwright() as p:
    b=p.chromium.launch(); res={}
    def ctxnew():
        c=b.new_context(viewport={'width':390,'height':800}); c.route('https://mock.supabase.co/**',handle)
        c.add_init_script('try{if(!localStorage.getItem("qv-auth"))localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')}catch(e){}'); return c
    URL='http://127.0.0.1:8793/app/index.html?org='+ORG
    c=ctxnew(); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8793/check.html'); pg.click('#run'); pg.wait_for_timeout(9000)
    print(pg.inner_text('#out')[:1600]); print('errors:',errs); b.close()
