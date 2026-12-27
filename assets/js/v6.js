/* v6 motion: progressive enhancement only */
(function(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});});
  document.querySelectorAll('.qv-page:not(.adm-x) main>section').forEach(function(s){if(s.getBoundingClientRect().top>innerHeight){s.classList.add('qv-reveal');io.observe(s);}});
  var sc=document.querySelector('.scene');
  if(sc&&matchMedia('(pointer:fine)').matches){
    sc.addEventListener('pointermove',function(e){var r=sc.getBoundingClientRect();sc.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*16+'deg');sc.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*12+'deg');});
    sc.addEventListener('pointerleave',function(){sc.style.removeProperty('--rx');sc.style.removeProperty('--ry');});
  }
})();
/* Phase 3: offline and session-ended notices */
(function(){
  function bar(id,text,link){
    var old=document.getElementById(id);if(old)old.remove();if(!text)return;
    var d=document.createElement('div');d.id=id;d.setAttribute('role','status');d.textContent=text+' ';
    d.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;padding:12px 16px;border-radius:12px;background:#111113;color:#fff;border:1px solid #5EEAD4;pointer-events:none';
    if(link){var a=document.createElement('a');a.href=link;a.textContent='Sign in again';a.style.color='#5EEAD4';a.style.pointerEvents='auto';d.appendChild(a);}
    document.body.appendChild(d);
  }
  function net(){bar('v6-offline',navigator.onLine?'':'You are offline. Some actions need a connection.');}
  addEventListener('online',net);addEventListener('offline',net);net();
  var c=window.QVCore&&window.QVCore.client;
  if(c&&c.auth.onAuthStateChange&&!/auth\.html$/.test(location.pathname)){
    var had=false,up=/\/(app|admin)\//.test(location.pathname)?'../':'';
    c.auth.onAuthStateChange(function(ev,s){if(s){had=true;bar('v6-session','');}else if(had&&ev==='SIGNED_OUT')bar('v6-session','Your session has ended.',up+'auth.html');});
  }
})();
/* Phase 3: signature motion */
(function(){
  var H=document.documentElement;
  document.addEventListener('visibilitychange',function(){H.classList.toggle('qv-paused',document.hidden);});
  var I=['M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6','M12 3l8 4v5c0 5-4 8-8 9-4-1-8-4-8-9V7z','M4 20V10m6 10V4m6 16v-7m4 7H3'];
  document.querySelectorAll('.p-grid article').forEach(function(a,i){a.insertAdjacentHTML('afterbegin','<svg class="qv-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+I[i%3]+'"/></svg>');});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||/\/(app|admin)\//.test(location.pathname)||!document.querySelector('.v-home,.v-features,.v-about,.v-security'))return;
  var bar=document.createElement('div');bar.className='qv-progress';bar.setAttribute('aria-hidden','true');document.body.appendChild(bar);
  var orbit=document.querySelector('.v-home .scene'),story=null,q=0;
  document.querySelectorAll('.v-home h2').forEach(function(h){if(/From first bill/.test(h.textContent)){var s=h.closest('section'),n=s.querySelector('h3');if(n){story=n.parentElement.parentElement;story.classList.add('qv-story');}}});
  function frame(){q=0;var max=H.scrollHeight-innerHeight;bar.style.scale=(max>0?Math.min(1,scrollY/max):0)+' 1';
    if(orbit&&innerWidth>820&&scrollY<innerHeight)orbit.style.translate='0 '+(scrollY*.12)+'px';
    if(story)[].forEach.call(story.children,function(c){var r=c.getBoundingClientRect();c.classList.toggle('on',r.top<innerHeight*.75);});}
  addEventListener('scroll',function(){if(!q)q=requestAnimationFrame(frame);},{passive:true});frame();
})();
/* Phase 5: screen transition */
(function(){
  var v=document.getElementById('view');if(!v)return;
  addEventListener('hashchange',function(){v.classList.remove('v6-enter');void v.offsetWidth;v.classList.add('v6-enter');});
  v.addEventListener('animationend',function(e){if(e.target===v)v.classList.remove('v6-enter');});
})();
/* Phase 7: system states and dialog accessibility */
(function(){
  var cfg=window.QV_CONFIG||{};
  if(cfg.MAINTENANCE&&/\/(app|admin)\/|(auth|workspaces|team|billing)\.html/.test(location.pathname)){
    var m=document.createElement('div');m.className='v6-maint';m.setAttribute('role','alert');m.textContent=typeof cfg.MAINTENANCE==='string'?cfg.MAINTENANCE:'QELVYRO is under maintenance. Please try again later.';document.body.appendChild(m);
    [].forEach.call(document.body.children,function(c){if(c!==m)c.inert=true;});
  }
  var last=null,open=null;
  function scan(){
    document.querySelectorAll('p,div,main').forEach(function(e){var l=!e.children.length&&/^Loading[^.…]{0,20}(…|\.\.\.)$/.test(e.textContent.trim());
      if(l&&!e.classList.contains('v6-skel')){e.classList.add('v6-skel');e.setAttribute('role','status');}else if(!l&&e.classList.contains('v6-skel')){e.classList.remove('v6-skel');}});
    document.querySelectorAll('.qv-err,#err,#manual-error,[id$=err]').forEach(function(e){if(!e.hasAttribute('role'))e.setAttribute('role','alert');});
    var d=document.querySelector('[role=dialog]:not(.modal)');
    if(d&&d!==open){open=d;if(!d.contains(document.activeElement)){var f=d.querySelector('input,select,textarea,button');if(f)f.focus();}}
    else if(!d&&open){open=null;if(last&&last.isConnected)last.focus();}
  }
  document.addEventListener('focusin',function(e){if(!e.target.closest('[role=dialog]'))last=e.target;});
  document.addEventListener('keydown',function(e){
    if(!open||!open.isConnected)return;
    if(e.key==='Escape'){var c=[].filter.call(open.querySelectorAll('button'),function(b){return /^cancel$/i.test(b.textContent.trim());})[0];if(c)c.click();return;}
    if(e.key!=='Tab')return;
    var f=[].filter.call(open.querySelectorAll('a[href],button,input,select,textarea'),function(x){return !x.disabled&&x.offsetParent!==null;});if(!f.length)return;
    var a=f[0],z=f[f.length-1];
    if(e.shiftKey&&(document.activeElement===a||!open.contains(document.activeElement))){e.preventDefault();z.focus();}
    else if(!e.shiftKey&&(document.activeElement===z||!open.contains(document.activeElement))){e.preventDefault();a.focus();}
  });
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true,characterData:true});scan();
})();
(function(){if(document.querySelector('main,[role=main],#main'))return;var m=document.querySelector('#pane,.qv-console,.qv-center');if(m)m.setAttribute('role','main');})();
(function(){var v=document.getElementById('view');if(!v)return;function r(){v.setAttribute('data-r',(location.hash.replace(/^#\//,'').split('/')[0])||'home');}addEventListener('hashchange',r);r();})();
