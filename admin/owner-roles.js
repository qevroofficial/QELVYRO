(async function(){
'use strict';var C=QVCore,$=function(id){return document.getElementById(id)};
if(!C.configured){C.setupMissing();return}var session=await C.requireSession('../');if(!session)return;
$('out').onclick=function(){C.signOut('../index.html')};
var gate=await C.client.rpc('am_i_platform_admin');
if(gate.error||gate.data!==true){$('gate').textContent='Only the designated platform owner can manage staff access.';return}
$('gate').hidden=true;$('panel').hidden=false;
function say(s,bad){$('status').textContent=s;$('status').style.color=bad?'var(--qv-bad)':'var(--qv-ok)'}
var presets={
 admin:{'cms.read':true,'cms.write':true,'cms.publish':true,'features.read':true,'features.write':true,'support.read':true,'support.write':true,'billing.read':true,'billing.write':true,'users.read':true,'users.write':true,'analytics.read':true,'roles.read':true},
 billing_manager:{'billing.read':true,'billing.write':true,'analytics.read':true},
 content_editor:{'cms.read':true,'cms.write':true},
 support_agent:{'support.read':true,'support.write':true,'users.read':true},
 analyst:{'analytics.read':true,'billing.read':true,'features.read':true,'cms.read':true,'roles.read':true}
};
function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
async function search(){var q=$('query').value.trim();if(q.length<3){say('Enter at least three characters.',true);return}
$('results').textContent='Searching…';try{var r=await C.client.rpc('platform_search_users',{p_query:q});if(r.error)throw r.error;$('results').replaceChildren();(r.data||[]).forEach(function(u){
 var card=document.createElement('div');card.className='person';
 var info=document.createElement('div');var name=document.createElement('strong');name.textContent=u.full_name||u.email;var sub=document.createElement('p');sub.className='qv-mu';sub.textContent=u.email+' · '+(u.role_key|| (u.has_platform_access?'Platform admin':'No platform role'));info.append(name,sub);
 var action=document.createElement('div');action.style.display='grid';action.style.gap='7px';
 if(u.role_key==='owner'){var protectedText=document.createElement('span');protectedText.className='qv-pill';protectedText.textContent='Protected owner';action.append(protectedText)}
 else {
  var sel=document.createElement('select');sel.className='qv-in';['admin','billing_manager','content_editor','support_agent','analyst'].forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=k.replace('_',' ');if(k===u.role_key)o.selected=true;sel.append(o)});
  var reason=document.createElement('input');reason.className='qv-in';reason.placeholder='Reason (min 8 chars)';
  var save=document.createElement('button');save.className='qv-btn pri';save.textContent='Assign / update';
  save.onclick=async function(){if(reason.value.trim().length<8){say('Enter a reason of at least 8 characters.',true);return}if(!window.confirm('Assign or update '+u.email+' as '+sel.value.replace('_',' ')+'? The selected permissions will take effect immediately.'))return;save.disabled=true;try{var x=await C.client.rpc('platform_set_role',{p_user_id:u.user_id,p_role:sel.value,p_permissions:presets[sel.value],p_reason:reason.value.trim()});if(x.error)throw x.error;say('Role saved and audit event recorded.');await search()}catch(e){say(C.msg(e),true)}finally{save.disabled=false}};
  action.append(sel,reason,save);
  if(u.role_key){var revoke=document.createElement('button');revoke.className='qv-btn';revoke.textContent='Revoke platform role';revoke.onclick=async function(){var why=window.prompt('Reason for revocation (at least 8 characters):');if(!why||why.trim().length<8)return; if(!window.confirm('Remove platform access for this staff member?'))return;revoke.disabled=true;try{var x=await C.client.rpc('platform_revoke_role',{p_user_id:u.user_id,p_reason:why.trim()});if(x.error)throw x.error;say('Platform role revoked.');await search()}catch(e){say(C.msg(e),true)}finally{revoke.disabled=false}};action.append(revoke)}
 }
 card.append(info,action);$('results').append(card)
 });if(!(r.data||[]).length)$('results').textContent='No matching accounts.'}catch(e){$('results').textContent='';say(C.msg(e),true)}}
$('search').onclick=search;$('query').addEventListener('keydown',function(e){if(e.key==='Enter')search()});
})();