/* Loaded first, from its own file (the CSP blocks unlisted inline code), so a failed or
   broken script can never leave the MFA page on "Loading". */
(function(){
 function fatal(message){
  var box=document.getElementById('box');
  if(!box||!/^Loading…?$/.test((box.textContent||'').trim()))return;
  box.innerHTML='<h1>Secure sign-in could not continue</h1><p class="qv-err" role="alert"></p><button class="qv-btn pri" type="button">Retry</button> <a class="qv-btn" href="login.html">Back to owner sign-in</a>';
  box.querySelector('p').textContent=message;
  box.querySelector('button').addEventListener('click',function(){location.reload();});
 }
 var failed='The MFA page could not start. Check your connection and retry.';
 window.addEventListener('error',function(){fatal(failed);},true);
 window.addEventListener('unhandledrejection',function(){fatal(failed);});
 setTimeout(function(){fatal(failed);},20000);
})();
