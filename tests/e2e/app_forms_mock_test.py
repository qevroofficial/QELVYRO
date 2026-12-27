# Each main form saves one record that reaches the (mock) cloud.
import os,sys
src=open('tests/e2e/app_sync_mock_test.py').read(); exec(src[:src.index('with sync_playwright')].replace('8791','8790'))
FILL='''()=>{const r=document.querySelector('#modals .modal:last-child')||document.querySelector('.modal')||document.querySelector('#view')||document.querySelector('#app');
for(const e of r.querySelectorAll('input,textarea,select')){if(!e.offsetParent||e.disabled||['checkbox','radio','file','hidden'].includes(e.type))continue;
 if(e.tagName=='SELECT'){if(!e.value&&e.options.length>1)e.selectedIndex=1}else if(!e.value){e.value=e.type=='date'?'2026-12-22':e.type=='time'?'10:00':(e.inputMode=='decimal'||e.inputMode=='numeric'||e.type=='number')?'5':(/mail/i.test(e.type+e.id+e.name+e.inputMode)?'a@b.co':e.type=='tel'?'3001234567':(e.type=='search'?'':'Test entry'))}
 e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}
return [...r.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>(b.dataset.act||'')+':'+b.innerText.trim().slice(0,20))}'''
import re
results={}
with sync_playwright() as p:
    b=p.chromium.launch()
    for t,route,coll,save in (('shop','items','items','item-save'),('shop','customers','customers','cust-save'),('shop','expenses','expenses','exp-save'),('clinic','appts','appointments','appt-save'),('agency','projects','projects','proj-save'),('law','cases','cases','case-save'),('shop','bills','invoices','ed-save'),('shop','quotes','quotations','ed-save')):
        put('meta','settings',{'id':'settings','setupDone':True,'bizType':t,'bizName':'Seeded Co','currency':'PKR','schemaVersion':3,'brand':'#8B5CF6'})
        ctx=b.new_context(viewport={'width':1200,'height':900});ctx.route('https://mock.supabase.co/**',handle)
        ctx.add_init_script('localStorage.setItem("qv-auth",'+json.dumps(json.dumps(session))+')')
        pg=ctx.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)[:100]))
        pg.goto('http://127.0.0.1:8790/app/index.html?org='+ORG);pg.wait_for_selector('#app.on');pg.evaluate('r=>location.hash="#/"+r',route);pg.wait_for_timeout(500)
        before={k for k in store if k[0]==coll}
        pg.locator('[data-act]:visible, a:visible').filter(has_text=re.compile(r'^\s*(Add|New|Create)')).first.click();pg.wait_for_timeout(500)
        if save=='ed-save':
            pg.click('[data-act=ed-custom]');pg.wait_for_timeout(300);pg.evaluate(FILL)
            pg.locator('.modal:visible button').last.click();pg.wait_for_timeout(400)
        else: pg.evaluate(FILL)
        pg.locator('[data-act='+save+']:visible').first.click();pg.wait_for_timeout(4500)
        ok=len({k for k in store if k[0]==coll}-before)==1 and not err
        results[coll]=ok
        print(coll,'saved' if ok else 'NOT SAVED: '+pg.inner_text('body')[-260:].replace('\n',' '),err[:2])
        ctx.close()
sys.exit(0 if all(results.values()) else 1)
