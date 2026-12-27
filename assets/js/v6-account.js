(function(){
  function tag(){document.querySelectorAll('p,div').forEach(function(p){var m=!p.children.length&&/^Latest manual payment: (waiting|approved|rejected)/.exec(p.textContent);
    var k=m?({waiting:'pending',approved:'approved',rejected:'rejected'})[m[1]]:null;if(k&&!p.classList.contains('v6-state'))p.classList.add('v6-state',k);});}
  if(document.body.classList.contains('v-bill')){new MutationObserver(tag).observe(document.body,{childList:true,subtree:true});tag();}
})();
/* hold billing content until it stops changing, so it does not jump */
(function(){
  if(!document.body.classList.contains('v-bill'))return;
  var B=document.body,t,done=false;B.classList.add('v6-wait');
  function show(){done=true;mo.disconnect();B.classList.remove('v6-wait');}
  var mo=new MutationObserver(function(r){if(done)return;if(r.every(function(m){return /remaining/i.test(m.target.textContent||'')&&m.type==='characterData';}))return;clearTimeout(t);t=setTimeout(show,450);});
  mo.observe(B,{childList:true,subtree:true});t=setTimeout(show,900);setTimeout(show,2500);
})();
