(async function(){
 'use strict';
 var box=document.getElementById('plans');if(!box)return;
 var lead=document.querySelector('.qv-hero .lead');
 var note=document.querySelector('.qv-hero .qv-note');
 function hideFree(){Array.prototype.forEach.call(box.querySelectorAll('.qv-plan'),function(card){var h=card.querySelector('h3');if(h&&h.textContent.trim().toLowerCase()==='free')card.remove()})}
 hideFree();new MutationObserver(hideFree).observe(box,{childList:true,subtree:true});
 try{
  var C=window.QVCore;if(!C||!C.client)throw new Error('Trial policy unavailable');
  var r=await C.client.rpc('public_trial_enabled');if(r.error)throw r.error;
  if(r.data===true){
   if(lead)lead.textContent='Start with a 7-day full-access free trial. Choose a paid plan when you are ready; your account is not charged automatically when the trial ends.';
   if(note)note.textContent='Every eligible account gets one trial with full product access. No automatic charge at expiry. Select and pay for a plan to continue.';
  }else{
   if(lead)lead.textContent='Choose a plan that fits your business and activate your workspace when you are ready.';
   if(note)note.textContent='Select a plan to unlock the features and workspace capacity your business needs.';
  }
 }catch(e){
  if(lead)lead.textContent='Choose a plan that fits your business and activate your workspace when you are ready.';
  if(note)note.textContent='Select a plan to unlock the features and workspace capacity your business needs.';
 }
})();