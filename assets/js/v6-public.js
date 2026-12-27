(function(){
var B=document.body,el=function(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e;};
if(B.classList.contains('v-features')){
 var F={Billing:['Add items','Take payment','Print or share','Rice 3,600 + Cooking oil 2,890'],Udhaar:['Bill','Part payment','Balance','Bill 7,940, paid 5,000, due 2,940'],Inventory:['Add stock','Sell','Low-item alert','20 in stock, 3 sold, 17 left'],Expenses:['Pick category','Enter amount','In reports','Rent, power, wages'],Profit:['Sales','Less costs','Net profit','7,940 - 6,200 - 500 = 1,240'],Quotations:['Send offer','Customer agrees','Make bill','Quotation becomes a bill'],'Team roles':['Invite','Choose role','Limited access','Staff cannot open reports'],'Backup and export':['Choose data','Download','Keep safe','Backup file and CSV'],'Offline copy':['Open workspace','Copy kept','Use on device','A copy of the workspace you use']};
 document.querySelectorAll('.row').forEach(function(r){var h=r.querySelector('h2,h3'),d=h&&F[h.textContent.trim()];if(!d)return;
  var o=el('ol','p-flow');d.slice(0,3).forEach(function(s){o.appendChild(el('li','',s));});
  var p=el('details');p.appendChild(el('summary','','Preview (sample)'));p.appendChild(el('p','',d[3]));
  var w=el('div','p-extra');w.appendChild(o);w.appendChild(p);r.appendChild(w);});
}
var box=document.getElementById('plans');
if(box){var wrap=el('div','p-table');box.parentNode.insertBefore(wrap,box.nextSibling);
 var build=function(){var cs=[].slice.call(box.querySelectorAll('.qv-plan')).filter(function(c){return c.offsetParent!==null;});if(!cs.length)return;
  var t=el('table','qv-table'),cap=el('caption','','Plan comparison');t.setAttribute('aria-label','Compare plan prices, limits and included features');t.appendChild(cap);
  var rows=cs.map(function(c){var li=[].map.call(c.querySelectorAll('li'),function(x){return x.textContent.trim();});var h=c.querySelector('h3'),pr=c.querySelector('.qv-price');return {n:h.textContent.trim(),p:pr?pr.textContent.trim():'',li:li};});
  var line=function(label,vals,head){var tr=el('tr'),th=el('th','',label);th.scope='row';tr.appendChild(th);vals.forEach(function(v){var cell=el(head?'th':'td','',v);if(head)cell.scope='col';tr.appendChild(cell);});t.appendChild(tr);};
  var find=function(r,re){return r.li.filter(function(x){return re.test(x);})[0]||'-';};
  line('Plan',rows.map(function(r){return r.n;}),true);line('Price',rows.map(function(r){return r.p;}));
  line('Members',rows.map(function(r){return find(r,/member/i);}));line('Records',rows.map(function(r){return find(r,/record/i);}));
  var other=[];rows.forEach(function(r){r.li.forEach(function(x){if(!/member|record/i.test(x)&&other.indexOf(x)<0)other.push(x);});});
  other.forEach(function(f){line(f,rows.map(function(r){return r.li.indexOf(f)>=0?'Included':'-';}));});
  wrap.textContent='';wrap.appendChild(t);};
 new MutationObserver(build).observe(box,{childList:true,subtree:true,attributes:true});build();}
if(B.classList.contains('v-legal')||B.classList.contains('v-security')){
 var hs=document.querySelectorAll('main h2,main h3');if(hs.length>2){var n=el('nav','p-toc');n.setAttribute('aria-label','On this page');
  hs.forEach(function(h,i){h.id=h.id||'s'+i;var a=el('a','',h.textContent);a.href='#'+h.id;n.appendChild(a);});
  var first=document.querySelector('main section, main .wrap');if(first)first.parentNode.insertBefore(n,first.nextSibling);}
}
})();
(function(){var seen=false;document.querySelectorAll('main h2,main h3').forEach(function(h){if(h.tagName==='H2')seen=true;else if(!seen)h.setAttribute('aria-level','2');});})();

/* Shared accessible mobile navigation; desktop navigation remains unchanged. */
(function(){
  var header=document.querySelector('.qv-hdr'),nav=header&&header.querySelector('.qv-nav');
  if(!header||!nav||document.body.classList.contains('adm-x'))return;
  var current=location.pathname.split('/').pop()||'index.html';
  nav.querySelectorAll('a[href]').forEach(function(a){
    try{var u=new URL(a.href,location.href);if(u.pathname.split('/').pop()===current&&!u.search){a.setAttribute('aria-current','page');}}
    catch(e){}
  });
  var btn=document.createElement('button');btn.type='button';btn.className='qv-menu-toggle';btn.setAttribute('aria-controls','qv-main-nav');btn.setAttribute('aria-expanded','false');
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span>';
  nav.id=nav.id||'qv-main-nav';header.querySelector('.qv-wrap').insertBefore(btn,nav);
  function setOpen(open,focus){nav.dataset.open=open?'true':'false';btn.setAttribute('aria-expanded',String(open));btn.querySelector('span').textContent=open?'Close':'Menu';btn.setAttribute('aria-label',open?'Close navigation menu':'Open navigation menu');if(open&&focus){var first=nav.querySelector('a[href]');if(first)first.focus();}}
  btn.addEventListener('click',function(){setOpen(nav.dataset.open!=='true',false);});
  nav.addEventListener('click',function(e){if(e.target.closest('a'))setOpen(false,false);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&nav.dataset.open==='true'){setOpen(false,false);btn.focus();}});
  document.addEventListener('click',function(e){if(nav.dataset.open==='true'&&!header.contains(e.target))setOpen(false,false);});
  var mq=window.matchMedia('(min-width: 821px)');function resize(e){if(e.matches)setOpen(false,false);}if(mq.addEventListener)mq.addEventListener('change',resize);else if(mq.addListener)mq.addListener(resize);
})();
