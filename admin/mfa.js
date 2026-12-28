(async function(){
'use strict';
var C=window.QVCore,box=document.getElementById('box'),m=C&&C.client&&C.client.auth.mfa,esc=C&&C.esc;
if(!C||!C.configured){if(C)C.setupMissing();else throw new Error('Core script missing');return;}
if(!m)throw new Error('Sign-in library missing');
function withTimeout(promise,ms,label){
 var timer;
 return Promise.race([
  Promise.resolve(promise),
  new Promise(function(_,reject){timer=setTimeout(function(){reject(new Error(label+' timed out. Check your connection, then retry.'));},ms);})
 ]).finally(function(){clearTimeout(timer);});
}
var session;
try{session=await withTimeout(C.requireSession('../'),12000,'Secure session check');}
catch(err){
 box.innerHTML='<h1>Secure sign-in could not continue</h1><p class="qv-err" role="alert">'+C.esc(C.msg(err))+'</p><button class="qv-btn pri" id="retry-session" type="button">Retry</button> <a class="qv-btn" href="login.html">Back to owner sign-in</a>';
 document.getElementById('retry-session').addEventListener('click',function(){location.reload();});
 return;
}
if(!session)return;
var heading='<h1>Two-factor sign-in</h1><p class="qv-mu">Enter the current 6-digit code from your authenticator app. Codes refresh automatically every 30 seconds.</p>';
function message(id,value){var el=document.getElementById(id);if(el)el.textContent=value||'';}
function showFailure(err,id){message(id,C.msg(err));}
function bindClear(){var field=document.getElementById('c');if(field){field.addEventListener('input',function(){message('e','');field.value=field.value.replace(/\D/g,'').slice(0,6)});field.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.isComposing){e.preventDefault();field.form.requestSubmit()}});}}
function codeForm(factorId,buttonText){
 box.innerHTML=heading+'<form id="mfa-form" novalidate><label class="qv-fld"><span>6-digit authenticator code</span><input class="qv-in" id="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label><p class="qv-err" id="e" role="alert" aria-live="polite"></p><button class="qv-btn pri" id="verify" type="submit" style="width:100%">'+buttonText+'</button></form><p><a href="login.html">Sign in again</a></p>';
 bindClear();
 document.getElementById('mfa-form').addEventListener('submit',async function(e){
  e.preventDefault();message('e','');
  var input=document.getElementById('c'),button=document.getElementById('verify'),code=input.value.trim();
  if(!/^\d{6}$/.test(code)){message('e','Enter all 6 digits from your authenticator app.');input.focus();return;}
  button.disabled=true;button.textContent='Verifying code…';
  try{
   var result=await withTimeout(m.challengeAndVerify({factorId:factorId,code:code}),15000,'Authenticator verification');
   if(result&&result.error)throw result.error;
   message('e','Verification complete. Opening your secure owner dashboard…');
   /* mfa-guard starts the owner session and navigates after successful verification. */
  }catch(err){showFailure(err,'e');input.select();}
  finally{button.disabled=false;button.textContent='Verify and continue';}
 });
}
async function draw(){
 box.innerHTML=heading+'<p class="qv-mu">Checking your authenticator…</p>';
 var factors=await withTimeout(m.listFactors(),12000,'Authenticator lookup');
 if(factors.error)throw factors.error;
 var assurance=await withTimeout(m.getAuthenticatorAssuranceLevel(),12000,'Authenticator verification check');
 if(assurance.error)throw assurance.error;
 var verified=(factors.data&&factors.data.totp||[]).filter(function(f){return f.status==='verified'});
 if(verified.length&&assurance.data&&assurance.data.currentLevel!=='aal2'){
  codeForm(verified[0].id,'Verify and continue');return;
 }
 if(verified.length){
  box.innerHTML=heading+'<p class="qv-ok"><b>Two-factor verification is complete.</b> Opening the owner dashboard…</p><a class="qv-btn pri" href="index.html">Continue to Super Admin</a>';return;
 }
 box.innerHTML=heading+'<p class="qv-mu">No verified authenticator is connected to this owner account yet. Set one up to protect the platform.</p><button class="qv-btn pri" id="setup" type="button">Set up authenticator</button><p class="qv-err" id="e" role="alert" aria-live="polite"></p>';
 document.getElementById('setup').addEventListener('click',async function(){
  var button=this;message('e','');button.disabled=true;button.textContent='Preparing secure setup…';
  try{
   /* Remove abandoned, unverified TOTP enrollments before creating a fresh factor. */
   var fresh=await withTimeout(m.listFactors(),12000,'Authenticator lookup');if(fresh.error)throw fresh.error;
   var all=(fresh.data&&fresh.data.all||[]).filter(function(f){return f.factor_type==='totp'&&f.status!=='verified'});
   for(var i=0;i<all.length;i++){var removed=await withTimeout(m.unenroll({factorId:all[i].id}),10000,'Old authenticator cleanup');if(removed.error)throw removed.error;}
   var enrolled=await withTimeout(m.enroll({factorType:'totp',friendlyName:'QELVYRO authenticator'}),15000,'Authenticator setup');
   if(enrolled.error)throw enrolled.error;
   var factorId=enrolled.data.id,totp=enrolled.data.totp;
   box.innerHTML=heading+'<ol style="padding-left:20px"><li>Scan this QR code in Google Authenticator, Microsoft Authenticator, Authy or 1Password.<div style="background:#fff;padding:10px;display:inline-block;border-radius:10px;margin:8px 0"><img alt="Authenticator setup QR code" width="180" height="180" src="'+esc(totp.qr_code)+'"></div><p class="qv-mu">If scanning is unavailable, enter this setup key manually:</p><p><code>'+esc(totp.secret)+'</code></p></li><li>Enter the current 6-digit code shown in your app.</li></ol><form id="mfa-form" novalidate><label class="qv-fld"><span>6-digit authenticator code</span><input class="qv-in" id="c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label><p class="qv-err" id="e" role="alert" aria-live="polite"></p><button class="qv-btn pri" id="verify" type="submit" style="width:100%">Verify and enable</button></form><p><a href="login.html">Sign in again</a></p>';
   bindClear();
   document.getElementById('mfa-form').addEventListener('submit',async function(e){
    e.preventDefault();message('e','');var input=document.getElementById('c'),verify=document.getElementById('verify'),code=input.value.trim();
    if(!/^\d{6}$/.test(code)){message('e','Enter all 6 digits from your authenticator app.');input.focus();return;}
    verify.disabled=true;verify.textContent='Verifying code…';
    try{var result=await m.challengeAndVerify({factorId:factorId,code:code});if(result&&result.error)throw result.error;message('e','Authenticator verified. Opening your secure owner dashboard…');}
    catch(err){showFailure(err,'e');input.select();}
    finally{verify.disabled=false;verify.textContent='Verify and enable';}
   });
  }catch(err){showFailure(err,'e');button.disabled=false;button.textContent='Try setup again';}
 });
}
try{await draw();}catch(err){box.innerHTML=heading+'<p class="qv-err" role="alert">'+esc(C.msg(err))+'</p><button class="qv-btn" id="retry" type="button">Try again</button> <a class="qv-btn pri" href="login.html">Sign in again</a>';document.getElementById('retry').addEventListener('click',function(){draw().catch(function(e){box.innerHTML=heading+'<p class="qv-err" role="alert">'+esc(C.msg(e))+'</p>';});});}
})();
