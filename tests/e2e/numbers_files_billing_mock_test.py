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
    if '/rpc/org_trial_status' in u: return js({'has_access':True,'trial_status':'active','trial_active':True})
    return js({})
with sync_playwright() as p:
    b=p.chromium.launch(); res={}
    def ctxnew():
        c=b.new_context(viewport={'width':390,'height':800}); c.route('https://mock.supabase.co/**',handle)
        c.add_init_script('try{if(!localStorage.getItem("qv-auth"))localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')}catch(e){}'); return c
    URL='http://127.0.0.1:8793/app/index.html?org='+ORG
    # --- two devices create bill numbers at the same time
    cA,cB=ctxnew(),ctxnew(); A,B=cA.new_page(),cB.new_page(); errs=[]
    for pg in (A,B): pg.on('pageerror',lambda e: errs.append(str(e)))
    A.goto(URL); B.goto(URL); A.wait_for_selector('#app.on'); B.wait_for_selector('#app.on'); A.wait_for_timeout(2500); B.wait_for_timeout(2500)
    na=[A.evaluate("__appDebug.nextNumber('inv')") for _ in range(4)]; nb=[B.evaluate("__appDebug.nextNumber('inv')") for _ in range(4)]
    print('device A:',na); print('device B:',nb); print('no duplicates across devices:', len(set(na+nb))==8)
    # offline device keeps using its block
    cA.set_offline(True); more=[A.evaluate("__appDebug.nextNumber('inv')") for _ in range(3)]; print('A offline:',more,'unique vs B:',not set(more)&set(nb)); cA.set_offline(False)
    # --- files page
    A.goto(URL+'#/files'); A.wait_for_timeout(800); print('files empty:', 'No files yet' in A.inner_text('#view'))
    A.evaluate("""()=>{const f=new File([new Uint8Array(2048)],'Receipt March.pdf',{type:'application/pdf'});const dt=new DataTransfer();dt.items.add(f);const orig=document.createElement;document.createElement=function(t){const e=orig.call(document,t);if(t==='input'){setTimeout(()=>{Object.defineProperty(e,'files',{value:dt.files});e.onchange&&e.onchange()},50);e.click=function(){}}return e};}""")
    A.get_by_text('Upload a file').click(); A.wait_for_timeout(1800)
    print('uploaded to storage:',[k for k in files],'| shown:', 'Receipt March.pdf' in A.inner_text('#view'))
    A.get_by_text('Delete').first.click(); A.wait_for_timeout(400); A.locator('button[data-act=qv-fdel-yes]').click(); A.wait_for_timeout(1200); print('deleted:',len(files)==0)
    print('js errors:',errs[:3])
    # --- offline start (service worker + cached context)
    A.goto(URL); A.wait_for_selector('#app.on'); A.wait_for_timeout(2500)
    cA.set_offline(True)
    try:
        A.reload(); A.wait_for_selector('#app.on',timeout=12000); print('offline reload boots app:',True,'| role',A.evaluate('QV.role'))
    except Exception as e: print('offline reload FAILED:',str(e)[:100])
    cA.set_offline(False)
    # --- sign-out warning with pending changes + clear this device
    A.goto(URL+'#/cloud'); A.wait_for_timeout(800)
    print('cloud page buttons:', [x for x in A.locator('#view button, #view a').all_inner_texts() if x.strip()])
    # --- billing page
    c=ctxnew(); pg=c.new_page(); e2=[]; pg.on('pageerror',lambda e: e2.append(str(e)))
    pg.goto('http://127.0.0.1:8793/billing.html?org='+ORG); pg.wait_for_timeout(1000)
    print('billing shows Pro price:', 'Rs 1,500' in pg.inner_text('#plans'), '| buy button:', pg.locator('button[data-buy=pro]').count()==1)
    pg.evaluate("()=>{HTMLFormElement.prototype.submit=function(){window.__sub={a:this.action,f:Object.fromEntries(new FormData(this))}}}")
    pg.click('button[data-buy=pro]'); pg.wait_for_timeout(1200)
    print('checkout form posted to:',pg.evaluate('window.__sub'))
    print('edge function asked with order id:',invoked,'| errors',e2)
    pg.screenshot(path='/tmp/e2e/billing.png')
    b.close()
