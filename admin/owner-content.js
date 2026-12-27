(async function(){
'use strict';var C=QVCore,$=function(id){return document.getElementById(id)};
if(!C.configured){C.setupMissing();return}var s=await C.requireSession('../');if(!s)return;
$('out').onclick=function(){C.signOut('../index.html')};
var a=await C.client.rpc('platform_has_permission',{p_permission:'cms.publish'});if(a.error||a.data!==true){$('gate').textContent='You do not have permission to edit website text.';return}
$('gate').hidden=true;$('editor').hidden=false;
var PAGES={index:'Home',features:'Features',pricing:'Plans and pricing',about:'About',security:'Security',privacy:'Privacy',terms:'Terms','404':'Page not found'};
['index','features','pricing','about','security','privacy','terms','404'].forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=PAGES[k];$('page').appendChild(o)});
var fields=[],current='index';
function say(v,bad){$('status').textContent=v;$('status').style.color=bad?'var(--qv-bad)':'var(--qv-ok)'}
function dirty(){return fields.filter(function(f){return f.input.value!==f.saved})}
function field(key,label,original,value){
  var box=document.createElement('div');box.className='qv-card';
  var lab=document.createElement('label');lab.className='qv-fld';var sp=document.createElement('span');sp.textContent=label+(key.indexOf('s_')===0?' · all pages':'');
  var t=document.createElement('textarea');t.className='qv-in';t.rows=original.length>70?3:1;t.maxLength=3000;t.dataset.key=key;t.value=value;
  lab.appendChild(sp);lab.appendChild(t);box.appendChild(lab);
  var b=document.createElement('button');b.type='button';b.className='qv-btn sm';b.textContent='Original';b.onclick=function(){t.value=original};box.appendChild(b);
  $('fields').appendChild(box);fields.push({key:key,input:t,saved:value,original:original,box:box});
}
async function load(page){
  current=page;fields=[];$('fields').textContent='Loading…';say('');
  var html=await (await fetch('../'+page+'.html',{cache:'no-store'})).text();
  var doc=new DOMParser().parseFromString(html,'text/html');
  var r=await C.client.rpc('get_site_content',{p_page:page});if(r.error)throw r.error;var map=r.data||{};
  if($('page').value!==page)return;
  $('fields').textContent='';fields=[];
  doc.querySelectorAll('[data-edit],[data-edit-href],[data-edit-src]').forEach(function(n){
    var k=n.getAttribute('data-edit');
    if(k){var o=n.textContent;field(k,'Text: '+o.trim().slice(0,40),o,map[k]!==undefined?map[k]:o)}
    [['data-edit-href','href','Link'],['data-edit-src','src','Image']].forEach(function(p){var key=n.getAttribute(p[0]);if(!key)return;var o=n.getAttribute(p[1]);
      field(key,p[2]+': '+(n.textContent.trim()||n.getAttribute('alt')||o).slice(0,40),o,map[key]!==undefined?map[key]:o)});
  });
  filter();
}
function filter(){var q=$('find').value.toLowerCase();fields.forEach(function(f){f.box.hidden=q&&(f.input.value+' '+f.box.textContent).toLowerCase().indexOf(q)<0})}
function fail(e){say(C.msg(e),true)}
$('find').oninput=filter;
$('page').onchange=function(){if(dirty().length&&!window.confirm('Discard unsaved changes?')){this.value=current;return}load(this.value).catch(fail)};
window.addEventListener('beforeunload',function(e){if(dirty().length){e.preventDefault();e.returnValue=''}});
$('form').onsubmit=async function(e){e.preventDefault();var changed=dirty();if(!changed.length){say('Nothing has changed.');return}
  var bad=changed.filter(function(f){var v=f.input.value.trim();return /^(Link|Image)/.test(f.box.querySelector('span').textContent)&&v&&v!==f.original&&!(/^(https:\/\/|mailto:|tel:|#)/i.test(v)||(/^[A-Za-z0-9_\-.\/?=&#]+$/.test(v)&&v.indexOf('//')!==0))});
  if(bad.length){say('Links must start with https://, mailto:, tel: or # or be a page such as pricing.html.',true);bad[0].input.focus();return}
  var changes={};changed.forEach(function(f){var v=f.input.value;changes[f.key]=v===f.original||!v.trim()?null:v});
  var btn=this.querySelector('[type=submit]');btn.disabled=true;
  try{var x=await C.client.rpc('platform_save_site_content',{p_page:current,p_changes:changes});if(x.error)throw x.error;
    changed.forEach(function(f){if(changes[f.key]===null)f.input.value=f.original;f.saved=f.input.value});say('Saved '+changed.length+' change(s).')
  }catch(err){fail(err)}finally{btn.disabled=false}};
$('page').value='index';await load('index');
})().catch(function(e){var el=document.getElementById('status')||document.getElementById('gate');if(el)el.textContent=QVCore.msg(e)});
