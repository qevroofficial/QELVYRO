(function(){
 var box=document.getElementById('plans');if(!box)return;
 var lead=document.querySelector('.qv-hero .lead');
 if(lead)lead.textContent='Start with a 7-day full-access free trial. Choose a paid plan when you are ready; your account is not charged automatically when the trial ends.';
 var note=document.querySelector('.qv-hero .qv-note');
 if(note)note.textContent='Every eligible account gets one 7-day trial with full product access. No automatic charge at expiry. Select and pay for a plan to continue using paid workspace features.';
 function hideFree(){Array.prototype.forEach.call(box.querySelectorAll('.qv-plan'),function(card){var h=card.querySelector('h3');if(h&&h.textContent.trim().toLowerCase()==='free')card.remove()})}
 hideFree();new MutationObserver(hideFree).observe(box,{childList:true,subtree:true});
})();