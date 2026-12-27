(async function(){
'use strict';
var C=QVCore,$=function(id){return document.getElementById(id)},esc=C.esc;
if(!C.configured){C.setupMissing();return}
var session=await C.requireSession('../');if(!session)return;
$('out').onclick=function(){C.signOut('../index.html')};
$('theme').onclick=function(){C.toggleTheme()};
var gate=await C.client.rpc('platform_has_permission',{p_permission:'billing.read'});
if(gate.error||gate.data!==true){$('gate').textContent='You do not have permission to view billing.';return}
var adm=await C.client.rpc('am_i_platform_admin');var mayEdit=!adm.error&&adm.data===true;
if(!mayEdit)$('coupon-form').hidden=true;
$('gate').hidden=true;$('content').hidden=false;
function show(s,bad){$('status').hidden=false;$('status').textContent=s;$('status').style.borderColor=bad?'var(--qv-bad)':'var(--qv-ok)'}
function date(v){return v?new Date(v).toLocaleString():'—'}
function money(v,c){return (c==='USD'?'$':'Rs ')+(Number(v||0)/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}
async function load(){
 var a=await C.client.rpc('platform_billing_summary');if(a.error)throw a.error;var x=a.data||{};
 $('summary').innerHTML=[['orders_total','Orders'],['orders_pending','Pending'],['orders_paid','Paid'],['orders_failed','Failed'],['invoices_total','Invoices'],['revenue_paisa_pkr','PKR revenue (paisa)']].map(function(k){return '<div class="qv-stat"><b>'+Number(x[k[0]]||0).toLocaleString()+'</b><span>'+k[1]+'</span></div>'}).join('');
 var c=await C.client.rpc('platform_admin_list_coupons');if(c.error)throw c.error;
 $('coupons').innerHTML=(c.data||[]).map(function(v){return '<tr><td><b>'+esc(v.code)+'</b><div class="qv-mu">'+esc(v.description)+'</div></td><td>'+esc(v.discount_type==='percent'?(v.discount_value/100)+'%':money(v.discount_value,v.currency_code))+'</td><td>'+v.redemption_count+' / '+(v.max_redemptions==null?'∞':v.max_redemptions)+'</td><td>'+date(v.starts_at)+'<br>'+date(v.ends_at)+'</td><td>'+ (v.active?'Active':'Paused')+'</td><td>'+(mayEdit?'<button class="qv-btn sm" type="button" data-edit="'+v.id+'">Edit</button>':'')+'</td></tr>'}).join('')||'<tr><td colspan="6">No coupons created.</td></tr>';
 var i=await C.client.rpc('platform_list_invoices',{p_limit:100,p_offset:0});if(i.error)throw i.error;
 $('invoices').innerHTML=(i.data||[]).map(function(v){return '<tr><td><code>'+esc(v.invoice_number)+'</code></td><td>'+esc(v.plan_name)+'</td><td>'+money(v.amount_paisa-v.discount_paisa,v.currency_code)+'</td><td>'+esc(v.status)+'</td><td>'+date(v.issued_at)+'</td></tr>'}).join('')||'<tr><td colspan="5">No verified paid invoices yet.</td></tr>';
}
function reset(){ $('coupon-id').value='';$('coupon-form').reset();$('coupon-error').textContent=''}
$('reset-coupon').onclick=reset;
$('coupons').onclick=function(e){var b=e.target.closest('[data-edit]');if(!b)return;C.client.rpc('platform_admin_list_coupons').then(function(r){if(r.error)throw r.error;var v=(r.data||[]).find(function(z){return z.id===b.dataset.edit});if(!v)return;
 $('coupon-id').value=v.id;$('code').value=v.code;$('description').value=v.description;$('discount-type').value=v.discount_type;$('discount-value').value=v.discount_value;$('currency').value=v.currency_code;$('max-redemptions').value=v.max_redemptions??'';$('starts-at').value=v.starts_at?new Date(v.starts_at).toISOString().slice(0,16):'';$('ends-at').value=v.ends_at?new Date(v.ends_at).toISOString().slice(0,16):'';$('eligible-plans').value=(v.eligible_plan_ids||[]).join(',');$('active').value=String(v.active);$('coupon-form').scrollIntoView({behavior:'smooth',block:'start'});
 }).catch(function(err){show(C.msg(err),true)})};
$('coupon-form').onsubmit=async function(e){e.preventDefault();var b=this.querySelector('[type=submit]');b.disabled=true;$('coupon-error').textContent='';
 try{var val=function(id){return $(id).value.trim()};var plans=val('eligible-plans').split(',').map(function(x){return x.trim()}).filter(Boolean);
 var r=await C.client.rpc('platform_save_coupon',{p_id:val('coupon-id')||null,p_code:val('code'),p_description:val('description'),p_discount_type:val('discount-type'),p_discount_value:Number(val('discount-value')),p_currency:val('currency'),p_starts_at:val('starts-at')?new Date(val('starts-at')).toISOString():null,p_ends_at:val('ends-at')?new Date(val('ends-at')).toISOString():null,p_max_redemptions:val('max-redemptions')?Number(val('max-redemptions')):null,p_eligible_plan_ids:plans,p_active:val('active')==='true'});
 if(r.error)throw r.error;show('Coupon saved and audit event recorded.');reset();await load();
 }catch(err){$('coupon-error').textContent=C.msg(err)}finally{b.disabled=false}};
try{await load()}catch(err){show(C.msg(err)+' — confirm migration 019 is applied to the test database.',true)}
})();