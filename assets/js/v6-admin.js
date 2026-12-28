(function(){
  var ST={ok:/^(active|approved|paid|published|enabled|resolved)$/i,warn:/^(pending|draft|open|trial|under_review|more_info|in_progress)$/i,bad:/^(suspended|rejected|expired|archived|cancelled|disabled|failed)$/i};
  function mark(){
    document.querySelectorAll('button').forEach(function(b){if(/^(suspend|delete|archive|revoke|reject|restore|remove)\b/i.test(b.textContent.trim()))b.classList.add('v6-danger');});
    document.querySelectorAll('td,td>span,.qv-pill').forEach(function(e){if(e.children.length||e.classList.contains('v6-status'))return;var t=e.textContent.trim();for(var k in ST)if(ST[k].test(t)){if(e.tagName==='TD'){var s=document.createElement('span');s.className='v6-status '+k;s.textContent=t;e.textContent='';e.appendChild(s);}else e.classList.add('v6-status',k);return;}});
  }
  new MutationObserver(mark).observe(document.body,{childList:true,subtree:true});mark();
  /* extra confirmation where the page had none */
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button');if(b&&b.textContent.trim()==='Assign / update'&&!confirm('Assign this platform role? It changes what this person can manage.')){e.stopPropagation();e.preventDefault();}},true);
})();
/* grouped navigation and card tables on phones */
(function(){
  var side=document.querySelector('nav.side');
  if(side){var G=[['Money',/payment|plan|billing/i],['Customers',/support|analytics/i],['Website',/content|brand|email/i],['Access',/feature|role/i]];
    var links=[].slice.call(side.querySelectorAll('a'));G.forEach(function(g){var m=links.filter(function(a){return g[1].test(a.textContent);});if(!m.length)return;var h=document.createElement('span');h.className='v6-group';h.textContent=g[0];side.appendChild(h);m.forEach(function(a){side.appendChild(a);});});}
  function label(){document.querySelectorAll('table').forEach(function(t){var h=[].map.call(t.querySelectorAll('tr:first-child th'),function(x){return x.textContent.trim();});if(!h.length)return;t.classList.add('v6-cards');
    t.querySelectorAll('tr').forEach(function(tr){[].forEach.call(tr.children,function(td,i){if(td.tagName==='TD'&&h[i]&&!td.dataset.l)td.dataset.l=h[i];});});});}
  new MutationObserver(label).observe(document.body,{childList:true,subtree:true});label();
})();

/* Cross-admin live updates. Never discard a form the operator is editing. */
(function(){
  var C=window.QVCore;if(!C||!C.client||!window.QVLive)return;
  var hasUnsavedEdits=false;
  document.addEventListener('input',function(e){if(e.target&&e.target.matches('input,textarea,select'))hasUnsavedEdits=true;},true);
  document.addEventListener('change',function(e){if(e.target&&e.target.matches('input,textarea,select'))hasUnsavedEdits=true;},true);
  document.addEventListener('reset',function(){window.setTimeout(function(){hasUnsavedEdits=false;},0)},true);
  function dirty(){return hasUnsavedEdits;}
  var notice=null, pending=false;
  function show(){
    pending=true;
    if(!notice){notice=document.createElement('div');notice.className='qv-live-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
      notice.style.cssText='position:fixed;z-index:9999;right:16px;bottom:16px;max-width:min(420px,calc(100vw - 32px));padding:12px 14px;border:1px solid var(--qv-line,#ccd);border-radius:14px;background:var(--qv-card,#fff);box-shadow:0 12px 40px #0002;color:var(--qv-ink,#222);display:flex;gap:12px;align-items:center';
      var label=document.createElement('span');label.textContent='A platform change is available.';var btn=document.createElement('button');btn.type='button';btn.className='qv-btn pri sm';btn.textContent='Refresh';btn.addEventListener('click',function(){location.reload()});notice.append(label,btn);document.body.append(notice);
    }
    if(!dirty()&&!document.hidden){window.setTimeout(function(){if(pending&&!dirty()&&!document.hidden)location.reload()},1200);}
  }
  C.client.rpc('am_i_platform_admin').then(function(r){if(r.error||r.data!==true)return;window.QVLive.watchPlatform(function(){show()});});
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&pending&&!dirty())location.reload()});
})();

/* Responsive admin navigation: desktop rail + accessible mobile drawer. */
(function(){
 var body=document.body,side=document.querySelector('nav.side'),hdr=document.querySelector('.qv-hdr');
 if(!side||!hdr)return;
 var wrap=hdr.querySelector('.qv-wrap');if(!wrap)return;
 var toggle=document.createElement('button');toggle.type='button';toggle.className='adm-menu-toggle';toggle.setAttribute('aria-label','Open admin navigation');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','admin-navigation');toggle.innerHTML='&#9776;';
 side.id='admin-navigation';side.setAttribute('aria-label','Admin navigation');
 wrap.insertBefore(toggle,wrap.firstChild);
 var backdrop=document.createElement('div');backdrop.className='adm-nav-backdrop';backdrop.setAttribute('aria-hidden','true');body.appendChild(backdrop);
 function setClosedState(){var mobile=window.innerWidth<1000;side.inert=mobile;side.setAttribute('aria-hidden',String(mobile))}
 function close(returnFocus){body.classList.remove('admin-nav-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open admin navigation');toggle.innerHTML='&#9776;';setClosedState();if(returnFocus&&toggle.getClientRects().length)toggle.focus()}
 function open(){body.classList.add('admin-nav-open');side.inert=false;side.setAttribute('aria-hidden','false');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Close admin navigation');toggle.innerHTML='&#10005;';var first=side.querySelector('a[href]');if(first)first.focus()}
 setClosedState();
 toggle.addEventListener('click',function(){body.classList.contains('admin-nav-open')?close(false):open()});
 backdrop.addEventListener('click',function(){close(true)});
 side.addEventListener('click',function(e){if(e.target.closest('a'))close(false)});
 document.addEventListener('keydown',function(e){
  if(!body.classList.contains('admin-nav-open'))return;
  if(e.key==='Escape'){close(true);return}
  if(e.key!=='Tab')return;
  var items=[].slice.call(side.querySelectorAll('a[href]:not([tabindex="-1"])')).filter(function(a){return a.getClientRects().length});
  if(!items.length)return;
  if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items[items.length-1].focus()}
  else if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0].focus()}
 });
 window.addEventListener('resize',function(){if(window.innerWidth>=1000)close(false);else if(body.classList.contains('admin-nav-open')){side.inert=false;side.setAttribute('aria-hidden','false')}else setClosedState()});
})();
