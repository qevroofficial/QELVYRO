(async function(){
'use strict';
var C=window.QVCore,$=function(id){return document.getElementById(id)};
if(!C||!C.configured){if(C)C.setupMissing();return;}
var session=await C.requireSession('../');if(!session)return;
var out=$('out');if(out)out.onclick=function(){C.signOut('../index.html')};
var heading=document.querySelector('main h1');
var intro=document.querySelector('main .qv-mu');
if(heading)heading.textContent='Single platform owner';
if(intro)intro.textContent='QELVYRO has exactly one platform owner. Platform staff, additional administrators and role assignments are disabled. Ordinary users cannot promote themselves or anyone else.';
$('gate').textContent='Single-owner security is enabled. Platform staff accounts cannot be created, promoted or assigned privileges.';
$('gate').hidden=false;
$('panel').hidden=true;
})();
