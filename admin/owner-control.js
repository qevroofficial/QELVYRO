(async function () {
'use strict';
var C=QVCore, $=function(id){return document.getElementById(id)}, esc=C.esc;
if(!C.configured){C.setupMissing();return}
var session=await C.requireSession('../'); if(!session)return;
if(document.documentElement.getAttribute('data-theme')==='dark')$('mark').src='../assets/img/logo-mark-dark.svg';
$('out').onclick=function(){C.signOut('../index.html')};
$('theme').onclick=function(){C.toggleTheme();$('mark').src='../assets/img/'+(document.documentElement.getAttribute('data-theme')==='dark'?'logo-mark-dark.svg':'logo-mark.svg')};
var access=await C.client.rpc('am_i_platform_admin');
if(access.error||access.data!==true){
  $('gate').innerHTML='<h2>Owner access required</h2><p class="qv-mu">This control centre is available only to an authorised platform owner with any required second-factor check completed.</p><a class="qv-btn" href="index.html">Back to platform admin</a>';
  return;
}
$('gate').hidden=true; $('content').hidden=false;
function status(message,bad){var el=$('status');el.hidden=false;el.textContent=message;el.style.borderColor=bad?'var(--qv-bad)':'var(--qv-ok)'}
function stat(value,label){return '<div class="qv-stat"><b>'+Number(value||0).toLocaleString()+'</b><span>'+label+'</span></div>'}
function numberOrNull(v){return String(v).trim()===''?null:Number(v)}
async function loadOverview(){
 var r=await C.client.rpc('admin_control_overview');if(r.error)throw r.error;var x=r.data||{};
 $('stats').innerHTML=stat(x.users,'Accounts')+stat(x.workspaces,'Workspaces')+stat(x.active_trials,'Active trials')+stat(x.expired_trials,'Expired / revoked trials')+stat(x.paid_workspaces,'Paid workspaces')+stat(x.pending_payments,'Pending payments');
}
async function loadTrial(){
 var r=await C.client.rpc('admin_get_trial_settings');if(r.error)throw r.error;var x=r.data||{};
 $('trial-enabled').checked=x.enabled===true;
 $('duration').value=x.duration_days||7;
 $('reminders').value=Array.isArray(x.reminder_hours)?x.reminder_hours.join(','):'48,24';
}
async function loadPlans(){
 var r=await C.client.rpc('admin_list_plans');if(r.error)throw r.error;
 $('plan-rows').innerHTML=(r.data||[]).map(function(p){
  var internal=p.id==='free';
  return '<tr><td><b>'+esc(p.name)+'</b><div class="qv-mu"><code>'+esc(p.id)+'</code></div></td>'+
   '<td>'+(p.price_paisa==null?'Not purchasable':'Rs '+(p.price_paisa/100).toLocaleString())+'</td>'+
   '<td>'+Number(p.billing_days)+' days</td><td>'+(p.max_members==null?'Unlimited':p.max_members)+'</td>'+
   '<td>'+(p.max_records==null?'Unlimited':Number(p.max_records).toLocaleString())+'</td>'+
   '<td>'+(internal?'<span class="qv-pill">Internal state</span>':'<button class="qv-btn sm" type="button" data-edit="'+esc(p.id)+'">Edit plan</button>')+'</td></tr>';
 }).join('')||'<tr><td colspan="6">No plans found.</td></tr>';
}
async function editPlan(id){
 try{
  var plans=await C.client.rpc('admin_list_plans');if(plans.error)throw plans.error;
  var p=(plans.data||[]).find(function(x){return x.id===id});if(!p)throw new Error('Plan not found');
  var registry=await C.client.rpc('platform_list_features');if(registry.error)throw registry.error;
  var featureRows=(registry.data||[]).map(function(f){var checked=!!(p.features&&p.features[f.feature_key]);return '<label class="qv-fld"><span><input type="checkbox" data-feature="'+esc(f.feature_key)+'" '+(checked?'checked':'')+'> '+esc(f.display_name)+' <small>('+esc(f.status)+')</small></span></label>'}).join('');
  var modal=document.createElement('div');modal.className='qv-modal-bg';
  modal.innerHTML=[
   '<form class="qv-card qv-modal" id="plan-editor" role="dialog" aria-modal="true" aria-labelledby="plan-editor-title">',
   '<h2 id="plan-editor-title">Edit '+esc(p.name)+'</h2>',
   '<label class="qv-fld"><span>Display name</span><input class="qv-in" id="p-name" maxlength="80" required value="'+esc(p.name)+'"></label>',
   '<div class="qv-grid qv-g2">',
   '<label class="qv-fld"><span>Price (PKR)</span><input class="qv-in" id="p-price" type="number" min="0.01" step="0.01" value="'+(p.price_paisa==null?'':(p.price_paisa/100))+'"></label>',
   '<label class="qv-fld"><span>Billing days</span><input class="qv-in" id="p-days" type="number" min="1" max="366" value="'+p.billing_days+'"></label>',
   '<label class="qv-fld"><span>Member limit (blank = unlimited)</span><input class="qv-in" id="p-members" type="number" min="1" value="'+(p.max_members==null?'':p.max_members)+'"></label>',
   '<label class="qv-fld"><span>Record limit (blank = unlimited)</span><input class="qv-in" id="p-records" type="number" min="1" value="'+(p.max_records==null?'':p.max_records)+'"></label>',
   '<label class="qv-fld"><span>Display order</span><input class="qv-in" id="p-order" type="number" value="'+p.sort_order+'"></label></div>',
   '<fieldset><legend>Feature availability (registry flags)</legend>',
   (featureRows||'<p class="qv-mu">No feature definitions have been added yet.</p>'),
   '<p class="qv-mu">These flags are stored on the plan. Complete server enforcement across every business module remains a separate verification task.</p></fieldset>',
   '<p class="qv-err" id="p-error" role="alert"></p><div class="qv-row"><button class="qv-btn" type="button" id="p-cancel">Cancel</button><button class="qv-btn pri" type="submit">Save plan</button></div></form>'
  ].join('');
  document.body.appendChild(modal);$('p-cancel').onclick=function(){modal.remove()};
  modal.addEventListener('click',function(e){if(e.target===modal)modal.remove()});
  $('plan-editor').onsubmit=async function(e){
   e.preventDefault();var btn=this.querySelector('[type=submit]');btn.disabled=true;
   try{
    var features=Object.assign({},p.features||{});
    modal.querySelectorAll('[data-feature]').forEach(function(box){features[box.getAttribute('data-feature')]=box.checked});
    var price=$('p-price').value.trim()===''?null:Math.round(Number($('p-price').value)*100);
    var args={p_id:id,p_name:$('p-name').value.trim(),p_max_members:numberOrNull($('p-members').value),p_max_records:numberOrNull($('p-records').value),p_price_paisa:price,p_billing_days:Number($('p-days').value),p_sort_order:Number($('p-order').value),p_features:features};
    if(price!==null&&(!Number.isFinite(price)||price<1))throw new Error('Enter a valid positive PKR price.');
    if(!window.confirm('Save these plan name, price, limits, billing-period and feature-availability changes? New subscriptions may be affected; existing paid orders keep their recorded amount.')){btn.disabled=false;return}
    var saved=await C.client.rpc('admin_update_plan',args);if(saved.error)throw saved.error;
    modal.remove();status('Plan updated. Existing paid orders retain their recorded amount.');await loadPlans();await loadOverview();
   }catch(err){$('p-error').textContent=C.msg(err);btn.disabled=false}
  };
 }catch(e){status(C.msg(e),true)}
}
$('plan-rows').addEventListener('click',function(e){var b=e.target.closest('[data-edit]');if(b)editPlan(b.dataset.edit)});
$('trial-form').onsubmit=async function(e){
 e.preventDefault();$('trial-error').textContent='';var b=$('save-trial');b.disabled=true;
 try{
  var hrs=$('reminders').value.split(',').map(function(x){return Number(x.trim())}).filter(function(x){return Number.isInteger(x)&&x>0});
  if(!hrs.length||hrs.some(function(x){return x>168}))throw new Error('Enter reminder hours between 1 and 168, separated by commas.');
  if(!window.confirm('Save this trial policy for future trials? Existing trial end dates will remain unchanged.'))return;
  var r=await C.client.rpc('admin_save_trial_settings_v2',{p_enabled:$('trial-enabled').checked,p_duration_days:Number($('duration').value),p_reminder_hours:hrs});if(r.error)throw r.error;
  status('Trial policy saved. '+($('trial-enabled').checked?'New eligible accounts can claim a trial.':'New trial claims are disabled.')+' Existing active trials keep their original expiry dates.');
 }catch(err){$('trial-error').textContent=C.msg(err)}finally{b.disabled=false}
};
$('override-form').onsubmit=async function(e){
 e.preventDefault();$('override-error').textContent='';var action=$('trial-action').value;
 if(action==='revoke'){if(!window.confirm('Revoke this workspace trial? Its paid workspace actions will be locked immediately.'))return}else if(!window.confirm('Extend this workspace trial using the entered duration? This changes the workspace trial end date.'))return;
 var b=this.querySelector('[type=submit]');b.disabled=true;
 try{
  var r=await C.client.rpc('admin_set_trial_status',{p_org:$('org-id').value.trim(),p_action:action,p_days:Number($('extend-days').value),p_reason:$('reason').value.trim()});
  if(r.error)throw r.error;status('Trial action completed and written to the audit log.');$('override-form').reset();await loadOverview();
 }catch(err){$('override-error').textContent=C.msg(err)}finally{b.disabled=false}
};
try{await Promise.all([loadOverview(),loadTrial(),loadPlans()])}catch(e){status(C.msg(e)+' — confirm migration 010 has been applied to the Supabase project.',true)}
})();