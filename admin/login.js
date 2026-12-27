(async function(){
'use strict';
var C=window.QVCore, $=function(id){return document.getElementById(id)};
if(!C||!C.configured){if(C)C.setupMissing();return;}
/* A visit to this page always starts a fresh password-authenticated owner login. */
try{await C.client.rpc('platform_owner_end_session');}catch(e){}
try{await C.client.auth.signOut();}catch(e){}
$('owner-login').addEventListener('submit',async function(e){
 e.preventDefault();
 var email=$('email').value.trim(),password=$('password').value,button=$('submit');
 $('error').textContent='';
 if(!email||!password){$('error').textContent='Enter your owner email and password.';return;}
 button.disabled=true;
 try{
  var signed=await C.client.auth.signInWithPassword({email:email,password:password});
  if(signed.error)throw signed.error;
  var identity=await C.client.rpc('am_i_platform_owner_identity');
  if(identity.error||identity.data!==true){
   await C.client.auth.signOut();
   throw new Error('This account is not the designated QELVYRO platform owner.');
  }
  location.replace('mfa.html?next=index.html');
 }catch(err){$('error').textContent=C.msg(err);}
 finally{button.disabled=false;}
});
})();
