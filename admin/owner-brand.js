(async function(){
'use strict';var C=QVCore,$=function(id){return document.getElementById(id)};
if(!C.configured){C.setupMissing();return}var s=await C.requireSession('../');if(!s)return;
$('out').onclick=function(){C.signOut('../index.html')};
var a=await C.client.rpc('am_i_platform_admin');if(a.error||a.data!==true){$('gate').textContent='Owner access required.';return}
$('gate').hidden=true;$('form').hidden=false;
function say(v,bad){$('status').textContent=v;$('status').style.color=bad?'var(--qv-bad)':'var(--qv-ok)'}
function preview(){$('swatch').style.background=$('primary').value;$('preview-name').textContent=$('name').value||'QELVYRO'}
['name','primary'].forEach(function(id){$(id).addEventListener('input',preview)});
var r=await C.client.rpc('get_public_brand_config');if(r.error)throw r.error;var b=r.data||{};
$('name').value=b.product_name||'QELVYRO';$('primary').value=b.primary||'#18181B';$('primary-dark').value=b.primary_dark||'#000000';$('font').value=b.font||'inter';$('radius').value=b.radius||'standard';$('theme').value=b.theme_default||'system';$('logo-light').value=b.logo_light||'assets/img/logo-mark.svg';$('logo-dark').value=b.logo_dark||'assets/img/logo-mark-dark.svg';preview();
$('form').onsubmit=async function(e){e.preventDefault();if(!window.confirm('Apply these brand settings to shared QELVYRO pages? Existing logo paths and theme tokens will be updated.'))return;var btn=this.querySelector('[type=submit]');btn.disabled=true;try{
 var cfg={product_name:$('name').value.trim(),primary:$('primary').value,primary_dark:$('primary-dark').value,font:$('font').value,radius:$('radius').value,theme_default:$('theme').value,logo_light:$('logo-light').value.trim(),logo_dark:$('logo-dark').value.trim()};
 var x=await C.client.rpc('admin_save_brand_config',{p_config:cfg});if(x.error)throw x.error;say('Brand settings saved. Refresh a public page to see the updated tokens.');
}catch(e){say(C.msg(e),true)}finally{btn.disabled=false}};
})().catch(function(e){var el=document.getElementById('status');if(el)el.textContent=QVCore.msg(e)});
