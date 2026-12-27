(async function(){
'use strict';var C=QVCore,$=function(i){return document.getElementById(i)},esc=C.esc;
if(!C.configured){C.setupMissing();return}var s=await C.requireSession('../');if(!s)return;
$('out').onclick=function(){C.signOut('../index.html')};$('theme').onclick=function(){C.toggleTheme()};
var a=await C.client.rpc('platform_has_permission',{p_permission:'analytics.read'});if(a.error||a.data!==true){$('gate').textContent='You do not have permission to view analytics.';return}
$('gate').hidden=true;$('content').hidden=false;
var now=new Date(),start=new Date(now.getTime()-30*86400000);$('from').value=start.toISOString().slice(0,10);$('to').value=now.toISOString().slice(0,10);
function card(n,l){return '<div class="qv-stat"><b>'+esc(Number(n||0).toLocaleString())+'</b><span>'+l+'</span></div>'}
function money(n,c){return (c==='USD'?'$':'Rs ')+(Number(n||0)/100).toLocaleString(undefined,{maximumFractionDigits:2})}
function msg(t,b){$('status').hidden=false;$('status').textContent=t;$('status').style.borderColor=b?'var(--qv-bad)':'var(--qv-ok)'}
async function load(){var from=new Date($('from').value+'T00:00:00').toISOString(),to=new Date($('to').value+'T23:59:59.999').toISOString();var r=await C.client.rpc('platform_analytics_summary',{p_from:from,p_to:to});if(r.error)throw r.error;var x=r.data||{};
$('accounts').innerHTML=card(x.accounts_total,'Total accounts')+card(x.accounts_new_period,'New accounts in period')+card(x.workspaces_total,'Total workspaces')+card(x.active_workspaces,'Active workspaces');
$('trials').innerHTML=card(x.active_trials,'Active trials')+card(x.converted_trials,'Converted trials')+card(x.expired_trials,'Expired / revoked trials')+card(x.paid_workspaces,'Paid workspaces');
$('billing').innerHTML=card(x.orders_pending,'Pending orders')+card(x.orders_failed,'Failed orders')+card(x.paid_invoices_pkr,'Paid PKR invoices')+card(x.paid_invoices_usd,'Paid USD invoices')+card(money(x.revenue_paisa_pkr,'PKR'),'PKR revenue in selected period')+card(money(x.revenue_minor_usd,'USD'),'USD revenue in selected period')+card(money(x.estimated_mrr_paisa_pkr,'PKR'),'Estimated monthly recurring value')+card(money(x.estimated_mrr_minor_usd,'USD'),'Estimated monthly recurring value');
}
$('range').onsubmit=async function(e){e.preventDefault();var b=this.querySelector('[type=submit]');b.disabled=true;try{await load()}catch(x){msg(C.msg(x),true)}finally{b.disabled=false}};
try{await load()}catch(x){msg(C.msg(x)+' — confirm migration 023 is applied.',true)}
})();