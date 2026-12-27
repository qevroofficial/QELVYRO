(function(){
'use strict';
var C=window.QVCore;
if(!C||!C.client)return;
var originalRequire=C.requireSession;
C.requireSession=async function(back){
 var session=await originalRequire(back);
 if(!session)return null;
 var identity=await C.client.rpc('am_i_platform_owner_identity');
 if(identity.error||identity.data!==true){
  await C.client.auth.signOut();
  location.replace('login.html');
  return null;
 }
 return session;
};
var m=C.client.auth.mfa;
if(!m)return;
var originalEnroll=m.enroll.bind(m);
m.enroll=async function(args){
 var identity=await C.client.rpc('am_i_platform_owner_identity');
 if(identity.error||identity.data!==true)throw new Error('Only the designated platform owner can enroll an authenticator.');
 return originalEnroll(args);
};
var originalVerify=m.challengeAndVerify.bind(m);
m.challengeAndVerify=async function(args){
 var identity=await C.client.rpc('am_i_platform_owner_identity');
 if(identity.error||identity.data!==true)throw new Error('Only the designated platform owner can verify admin MFA.');
 var result=await originalVerify(args);
 if(!result.error){
  var started=await C.client.rpc('platform_owner_start_session');
  if(started.error)throw started.error;
  try{sessionStorage.setItem('qv_owner_session_expires_at',String(started.data));}catch(e){}
  location.replace('index.html');
 }
 return result;
};
var originalAal=m.getAuthenticatorAssuranceLevel.bind(m);
m.getAuthenticatorAssuranceLevel=async function(){
 var result=await originalAal();
 if(result.data&&result.data.currentLevel==='aal2'){
  var identity=await C.client.rpc('am_i_platform_owner_identity');
  if(identity.error||identity.data!==true){location.replace('login.html');return result;}
  var started=await C.client.rpc('platform_owner_start_session');
  if(started.error){await C.client.auth.signOut();location.replace('login.html?reauth=1');return result;}
  try{sessionStorage.setItem('qv_owner_session_expires_at',String(started.data));}catch(e){}
 }
 return result;
};
/* The sole owner must not be able to disable the required authenticator from this page. */
if(typeof MutationObserver!=='undefined'){
 new MutationObserver(function(){
  var remove=document.getElementById('rm');
  if(remove)remove.remove();
 }).observe(document.documentElement,{childList:true,subtree:true});
}
})();
