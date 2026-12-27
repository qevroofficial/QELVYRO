/* Applies website text and links saved by the admin (Website text page). Values are set as
   text / checked URLs only, never as HTML. The HTML file keeps the default. */
(function(){
'use strict';
var C=window.QV_CONFIG||{};
var page=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'')||'index';
if(['index','features','pricing','about','security','privacy','terms','404'].indexOf(page)<0)page='404';
var cacheKey='qv_content_'+page;
function safeUrl(v){return /^(https:\/\/|mailto:|tel:|#)/i.test(v)||/^[A-Za-z0-9_\-.\/]+(\?[^\s<>"']*)?(#[\w-]*)?$/.test(v)&&v.indexOf('//')!==0}
function each(attr,fn){document.querySelectorAll('['+attr+']').forEach(function(n){fn(n,n.getAttribute(attr))})}
function apply(map){
  each('data-edit',function(n,k){if(n._qvText===undefined)n._qvText=n.textContent;var v=map[k]!==undefined?String(map[k]):n._qvText;if(n.textContent!==v)n.textContent=v});
  [['data-edit-href','href'],['data-edit-src','src']].forEach(function(p){each(p[0],function(n,k){
    var d='_qv'+p[1];if(n[d]===undefined)n[d]=n.getAttribute(p[1]);
    var v=map[k]!==undefined&&safeUrl(String(map[k]))?String(map[k]):n[d];if(n.getAttribute(p[1])!==v)n.setAttribute(p[1],v)})});
}
try{var c=JSON.parse(localStorage.getItem(cacheKey)||'null');if(c)apply(c)}catch(e){}
if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY||/YOUR[-_]/i.test(C.SUPABASE_URL))return;
function load(){
  return fetch(C.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/get_site_content',{method:'POST',headers:{apikey:C.SUPABASE_ANON_KEY,'content-type':'application/json'},body:JSON.stringify({p_page:page})})
    .then(function(r){return r.ok?r.json():null}).then(function(map){
      if(!map||typeof map!=='object'||Array.isArray(map))return;
      apply(map);try{localStorage.setItem(cacheKey,JSON.stringify(map))}catch(e){}
    }).catch(function(){});
}
load();
document.addEventListener('visibilitychange',function(){if(!document.hidden)load()});
})();
