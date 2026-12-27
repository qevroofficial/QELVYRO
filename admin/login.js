(function(){
'use strict';
var C=window.QVCore, $=function(id){return document.getElementById(id)};
if(!C||!C.configured){if(C)C.setupMissing();return;}
var form=$('owner-login'),button=$('submit'),error=$('error'),busy=false;
function clearError(){error.textContent='';}
function withTimeout(promise,ms,label){
 var timer;
 return Promise.race([
  Promise.resolve(promise),
  new Promise(function(_,reject){timer=setTimeout(function(){reject(new Error(label+' timed out. Check your connection and try again.'));},ms);})
 ]).finally(function(){clearTimeout(timer);});
}
form.addEventListener('input',clearError);
form.addEventListener('keydown',function(e){
 if(e.key==='Enter'&&e.target.id==='email'){e.preventDefault();$('password').focus();}
});
/* Register the form immediately; network cleanup must never block page initialization. */
form.addEventListener('submit',async function(e){
 e.preventDefault();
 if(busy)return;
 var email=$('email').value.trim(),password=$('password').value;
 clearError();
 if(!email){error.textContent='Enter the email address registered as the platform owner.';$('email').focus();return;}
 if(!password){error.textContent='Enter your password to continue.';$('password').focus();return;}
 busy=true;button.disabled=true;button.textContent='Connecting securely…';
 try{
  /* End any previous owner session and clear the local Supabase session, but never wait forever. */
  await Promise.allSettled([
   withTimeout(C.client.rpc('platform_owner_end_session'),3500,'Previous owner session cleanup'),
   withTimeout(C.client.auth.signOut({scope:'local'}),3500,'Local sign-out')
  ]);
  button.textContent='Checking credentials…';
  var signed=await withTimeout(C.client.auth.signInWithPassword({email:email,password:password}),15000,'Sign-in request');
  if(signed.error)throw signed.error;
  button.textContent='Verifying owner access…';
  var identity=await withTimeout(C.client.rpc('am_i_platform_owner_identity'),10000,'Owner verification');
  if(identity.error)throw identity.error;
  if(identity.data!==true){
   await withTimeout(C.client.auth.signOut({scope:'local'}),3000,'Sign-out');
   throw new Error('This account is not the designated QELVYRO platform owner. Use the owner account.');
  }
  location.replace('mfa.html?next=index.html');
 }catch(err){
  error.textContent=C.msg(err);
 }finally{
  busy=false;button.disabled=false;button.textContent='Continue securely';
 }
});
})();
