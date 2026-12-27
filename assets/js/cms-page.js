(async function(){
'use strict';
var C=window.QVCore,root=document.getElementById('page');
function fail(s){var hd=document.createElement('h1');hd.className='sr-h1';hd.textContent='Page not found';root.replaceChildren(hd,document.createTextNode(s))}
if(!C||!C.configured){fail('Page content is temporarily unavailable.');return}
var slug=new URLSearchParams(location.search).get('slug')||'';
if(!/^[a-z0-9]+([-/][a-z0-9]+)*$/.test(slug)){fail('Page not found.');return}
async function load(){
 var r=await C.client.rpc('get_published_site_page',{p_slug:slug});
 if(r.error||!r.data){fail('This page is not available.');return}
 var p=r.data;
 document.title=(p.seo_title||p.title)+' · QELVYRO';
 var desc=document.querySelector('meta[name="description"]');if(desc&&p.meta_description)desc.content=p.meta_description;
 var oldRobots=document.querySelector('meta[name="robots"]');if(oldRobots)oldRobots.remove();
 var robots=document.createElement('meta');robots.name='robots';robots.content=p.robots||'index,follow';document.head.append(robots);
 var oldCanonical=document.querySelector('link[rel="canonical"]');if(oldCanonical)oldCanonical.remove();
 if(p.canonical_url){try{var u=new URL(p.canonical_url);if(u.protocol==='https:'){var c=document.createElement('link');c.rel='canonical';c.href=u.href;document.head.append(c)}}catch(e){}}
 root.replaceChildren();
 var sections=Array.isArray(p.content&&p.content.sections)?p.content.sections:[];
 sections.forEach(function(s){
  if(!s||!['hero','text','features','faq','cta'].includes(s.type))return;
  var sec=document.createElement('section');sec.className='qv-card';sec.style.marginBottom='18px';
  if(s.heading){var h=document.createElement(s.type==='hero'?'h1':'h2');h.textContent=s.heading;sec.append(h)}
  if(s.body){var body=document.createElement('p');body.textContent=s.body;sec.append(body)}
  if(Array.isArray(s.items)){var list=document.createElement('ul');s.items.slice(0,40).forEach(function(item){if(typeof item==='string'){var li=document.createElement('li');li.textContent=item;list.append(li)}});sec.append(list)}
  if(s.ctaLabel&&s.ctaUrl){var a=document.createElement('a');a.textContent=s.ctaLabel;try{var u=new URL(s.ctaUrl,location.origin);if(u.origin===location.origin||u.protocol==='https:'){a.href=u.href;a.className='qv-btn pri';sec.append(a)}}catch(e){}}
  root.append(sec);
 });
 if(!root.children.length)fail('This page does not contain published sections yet.');
}
await load();
if(window.QVLive)window.QVLive.watchPublic(function(ev){if((ev.event_type==='cms.changed'||ev.event_type==='cms.published')&&(ev.entity_key==='*'||ev.entity_key===slug))load().catch(function(){fail('This page could not be refreshed.');})});
})();
