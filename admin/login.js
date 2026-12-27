(async function(){
'use strict';
var C=window.QVCore, $=function(id){return document.getElementById(id)};
if(!C||!C.configured){if(C)C.setupMissing();return;}
var form=$('owner-login'), button=$('submit'), error=$('error');
function clearError(){error.textContent='';}
form.addEventListener('input',clearError);
form.addEventListener('keydown',function(e){
 if(e.key==='Enter'&&e.target.id==='email'){e.preventDefault();$('password').focus();}
});
/* A visit always starts a fresh password-authenticated owner login. */
try{await C.client.rpc('platform_owner_end_session');}catch(e){}
try{await C.client.auth.signOut();}catch(e){}
form.addEventListener('submit',async function(e){
 e.preventDefault();
 var email=$('email').value.trim(),password=$('password').value;
 clearError();
 if(!email){error.textContent='Enter the email address registered as the platform owner.';$('email').focus();return;}
 if(!password){error.textContent='Enter your password to continue.';$('password').focus();return;}
 button.disabled=true;button.textContent='Checking credentials…';
 try{
  var signed=await C.client.auth.signInWithPassword({email:email,password:password});
  if(signed.error)throw signed.error;
  var identity=await C.client.rpc('am_i_platform_owner_identity');
  if(identity.error)throw identity.error;
  if(identity.data!==true){
   await C.client.auth.signOut();
   throw new Error('This account is not the designated QELVYRO platform owner. Use the owner account or contact the project administrator.');
  }
  location.replace('mfa.html?next=index.html');
 }catch(err){error.textContent=C.msg(err);}
 finally{button.disabled=false;button.textContent='Continue securely';}
});
})();