(async function(){
 var C=window.QVCore;if(!C||!C.configured)return;
 var box=document.getElementById('plans'),org=new URLSearchParams(location.search).get('org')||localStorage.getItem('qv_org');
 function hideFree(){if(!box)return;Array.prototype.forEach.call(box.querySelectorAll('.qv-plan'),function(card){var h=card.querySelector('h3');if(h&&h.textContent.trim().toLowerCase()==='free')card.remove()})}
 if(box){hideFree();new MutationObserver(hideFree).observe(box,{childList:true,subtree:true})}
 var copy=document.querySelector('.qv-console>p[style*="font-size"]');
 if(copy)copy.textContent='Choose and pay for a plan to continue. Existing workspace data is retained if access expires.';
 if(!org)return;
 try{
  var r=await C.client.rpc('org_trial_status',{p_org:org});if(r.error)throw r.error;var t=r.data||{};
  var host=document.getElementById('result');if(!host)return;
  var card=document.createElement('div');card.className='qv-note';card.style.marginBottom='18px';
  if(t.trial_active&&t.trial_ends_at){
   var end=new Date(t.trial_ends_at);
   var started=t.trial_started_at?new Date(t.trial_started_at):new Date(end.getTime()-7*86400000),duration=Math.max(1,Math.ceil((end.getTime()-started.getTime())/86400000));
   card.innerHTML='<b>'+duration+'-day full-access trial</b><p style="margin:4px 0 0">Your trial ends '+C.esc(end.toLocaleString())+'. Choose a plan before expiry to keep full workspace access. No automatic charge will be made.</p><p id="trial-clock" style="margin:6px 0 0;font-weight:700"></p>';var clock=card.querySelector('#trial-clock');function tick(){var left=Math.max(0,end.getTime()-Date.now()),total=Math.floor(left/1000),days=Math.floor(total/86400),hours=Math.floor((total%86400)/3600),minutes=Math.floor((total%3600)/60),seconds=total%60;clock.textContent='Time remaining: '+days+'d '+hours+'h '+minutes+'m '+seconds+'s'}tick();window.setInterval(tick,1000);
  }else if(t.trial_status==='expired'||!t.has_access){
   card.innerHTML='<b>Trial access has ended.</b><p style="margin:4px 0 0">Workspace actions are locked until a paid plan is activated. Your existing data remains available and has not been deleted.</p>';
  }else if(t.paid_active){
   card.innerHTML='<b>Paid access is active.</b><p style="margin:4px 0 0">Your workspace plan is active. Billing history below shows recorded payments.</p>';
  }
  host.prepend(card);
 }catch(e){C.toast('Trial status could not be loaded. Refresh or contact support.',true)}
})();
// Show the owner the latest manual payment review result.
(async function () {
  try {
    var C = window.QVCore || window.QV, org = new URLSearchParams(location.search).get('org') || localStorage.getItem('qv_org'), box = document.getElementById('manual-payment');
    if (!C || !C.client || !org || !box) return;
    var r = await C.client.rpc('my_manual_payments', { p_org: org });
    if (r.error || !r.data || !r.data.length) return;
    var x = r.data[0], p = document.createElement('p');
    p.setAttribute('role', 'status');
    p.textContent = 'Latest manual payment: ' + ({ pending: 'waiting for review', approved: 'approved', rejected: 'rejected. You can choose a plan and submit again.' }[x.status] || x.status) + (x.review_note ? ' Note: ' + x.review_note : '');
    box.parentNode.insertBefore(p, box);
    if (x.status === 'under_review') p.textContent = 'Latest manual payment: under review.';
    if (x.status === 'more_info') {
      p.textContent = 'We need more information: ' + x.review_note;
      var i = document.createElement('input'), b = document.createElement('button');
      i.className = 'qv-in'; i.maxLength = 500; i.setAttribute('aria-label', 'Your reply'); b.className = 'qv-btn pri'; b.textContent = 'Send reply';
      b.onclick = async function () { var a = await C.client.rpc('respond_manual_payment', { p_order: x.order_id, p_reply: i.value }); p.textContent = a.error ? C.msg(a.error) : 'Reply sent. Waiting for review.'; if (!a.error) { i.remove(); b.remove(); } };
      p.after(i, b);
    }
  } catch (e) { /* status is optional; billing still works */ }
})();

// Subscription history and cancellation (owner only).
(async function () {
  try {
    var C = window.QVCore || window.QV, org = new URLSearchParams(location.search).get('org') || localStorage.getItem('qv_org'), at = document.getElementById('hist');
    if (!C || !C.client || !org || !at) return;
    var r = await C.client.rpc('my_subscription_history', { p_org: org });
    if (r.error || !Array.isArray(r.data)) return;
    var names = { renewed: 'Renewed', plan_changed: 'Plan changed', ended: 'Ended', cancel_requested: 'Cancelled (access stays until end date)', resumed: 'Resumed' };
    var box = document.createElement('div'), h = document.createElement('h3'), list = document.createElement('ul');
    box.className = 'qv-card'; h.textContent = 'Subscription history';
    r.data.forEach(function (x) { var li = document.createElement('li'); li.textContent = new Date(x.created_at).toLocaleDateString() + ': ' + (names[x.event] || x.event) + ', ' + x.plan_id; list.appendChild(li); });
    var cancelled = r.data[0] && r.data[0].event === 'cancel_requested', b = document.createElement('button'), note = document.createElement('p');
    b.type = 'button'; b.className = 'qv-btn sm'; b.textContent = cancelled ? 'Resume plan' : 'Cancel plan';
    note.textContent = 'Plans are prepaid and do not renew automatically. An upgrade starts when approved and unused days are not carried over.';
    b.onclick = async function () { var a = await C.client.rpc('set_subscription_cancel', { p_org: org, p_cancel: !cancelled }); if (a.error) note.textContent = C.msg(a.error); else location.reload(); };
    box.append(h, list, note, b);
    (at.closest('.qv-card') || at).after(box);
  } catch (e) { /* history is optional */ }
})();

// Show the chosen payment method's title, instructions and QR.
(function () {
  var sel = document.getElementById('manual-method'); if (!sel) return;
  var box = document.createElement('div'); box.setAttribute('aria-live', 'polite'); sel.closest('label').after(box);
  async function show() {
    box.textContent = ''; var C = window.QV; if (!C || !C.client || !sel.value) return;
    var r = await C.client.from('manual_method_details').select('account_title,instructions,qr_data').eq('method', sel.value).maybeSingle();
    var d = r && r.data; if (!d) return;
    [d.account_title && 'Account title: ' + d.account_title, d.instructions].forEach(function (t) { if (t) { var p = document.createElement('p'); p.textContent = t; box.appendChild(p); } });
    if (d.qr_data) { var i = document.createElement('img'); i.src = d.qr_data; i.alt = 'Payment QR code'; i.width = 200; box.appendChild(i); }
  }
  sel.addEventListener('change', show); sel.addEventListener('focus', show);
})();
