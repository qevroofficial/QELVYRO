(function(){
'use strict';
var C=window.QVCore;
if(!C||!C.client)return;
var m=C.client.auth.mfa;
if(!m)return;
function withTimeout(promise,ms,label){
 var timer;
 return Promise.race([
  Promise.resolve(promise),
  new Promise(function(_,reject){timer=setTimeout(function(){reject(new Error(label+' timed out. Check your connection, then retry.'));},ms);})
 ]).finally(function(){clearTimeout(timer);});
}
function ownerIdentity(){
 return withTimeout(C.client.rpc('am_i_platform_owner_identity'),8000,'Owner identity check').then(function(r){
  if(r.error)throw r.error;
  if(r.data!==true)throw new Error('This account is not the designated platform owner.');
  return true;
 });
}
function startOwnerSession(){
 return withTimeout(C.client.rpc('platform_owner_start_session'),8000,'Secure owner session').then(function(r){
  if(r.error)throw r.error;
  try{sessionStorage.setItem('qv_owner_session_expires_at',String(r.data));}catch(e){}
  return r.data;
 });
}
var originalRequire=C.requireSession;
C.requireSession=async function(back){
 var session=await withTimeout(originalRequire(back),10000,'Secure session restore');
 if(!session)return null;
 await ownerIdentity();
 return session;
};
var originalEnroll=m.enroll.bind(m);
m.enroll=async function(args){
 await ownerIdentity();
 return withTimeout(originalEnroll(args),15000,'Authenticator setup');
};
var originalVerify=m.challengeAndVerify.bind(m);
m.challengeAndVerify=async function(args){
 await ownerIdentity();
 var result=await withTimeout(originalVerify(args),15000,'Authenticator verification');
 if(result&&result.error)throw result.error;
 await startOwnerSession();
 location.replace('index.html');
 return result;
};
var originalAal=m.getAuthenticatorAssuranceLevel.bind(m);
m.getAuthenticatorAssuranceLevel=async function(){
 var result=await withTimeout(originalAal(),10000,'Authenticator assurance check');
 if(result.error)throw result.error;
 if(result.data&&result.data.currentLevel==='aal2'){
  await ownerIdentity();
  await startOwnerSession();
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