(async function(){
'use strict';var C=QVCore,$=function(i){return document.getElementById(i)},esc=C.esc;
if(!C.configured){C.setupMissing();return}var s=await C.requireSession('../');if(!s)return;
$('out').onclick=function(){C.signOut('../index.html')};$('theme').onclick=function(){C.toggleTheme()};
var a=await C.client.rpc('am_i_platform_admin');if(a.error||a.data!==true){$('gate').textContent='Owner access required.';return}
$('gate').hidden=true;$('content').hidden=false;
var names={trial_started:'Trial welcome',trial_ending:'Trial ending reminder',trial_ended:'Trial ended'};
function msg(t,bad){$('status').hidden=false;$('status').textContent=t;$('status').style.borderColor=bad?'var(--qv-bad)':'var(--qv-ok)'}
async function load(){var r=await C.client.rpc('platform_list_email_templates');if(r.error)throw r.error;
 $('templates').innerHTML=(r.data||[]).map(function(t){return '<form class="qv-card" data-event="'+esc(t.event_type)+'"><h2>'+esc(names[t.event_type]||t.event_type)+'</h2><label class="qv-fld"><span>Subject</span><input class="qv-in" name="subject" maxlength="160" required value="'+esc(t.subject)+'"></label><label class="qv-fld"><span>Heading</span><input class="qv-in" name="heading" maxlength="120" required value="'+esc(t.heading)+'"></label><label class="qv-fld"><span>Body</span><textarea class="qv-in" name="body_text" rows="5" maxlength="2000" required>'+esc(t.body_text)+'</textarea></label><label class="qv-fld"><span><input type="checkbox" name="active" '+(t.active?'checked':'')+'> Enabled</span></label><div class="qv-note"><b>Preview</b><div data-preview>'+esc(t.heading)+' — '+esc(t.body_text)+'</div></div><p class="qv-err" role="alert"></p><button class="qv-btn pri" type="submit">Save template</button></form>'}).join('')||'<div class="qv-card">No templates are configured.</div>';
}
$('templates').addEventListener('input',function(e){var f=e.target.closest('form');if(!f)return;var p=f.querySelector('[data-preview]');p.textContent=f.elements.heading.value+' — '+f.elements.body_text.value});
$('templates').addEventListener('submit',async function(e){if(e.target.tagName!=='FORM')return;e.preventDefault();var f=e.target,b=f.querySelector('[type=submit]');b.disabled=true;f.querySelector('[role=alert]').textContent='';
 try{var r=await C.client.rpc('platform_save_email_template',{p_event_type:f.dataset.event,p_subject:f.elements.subject.value.trim(),p_heading:f.elements.heading.value.trim(),p_body_text:f.elements.body_text.value.trim(),p_active:f.elements.active.checked});if(r.error)throw r.error;msg('Template saved. New queued emails use the updated copy.')}
 catch(x){f.querySelector('[role=alert]').textContent=C.msg(x)}finally{b.disabled=false}});
try{await load()}catch(e){msg(C.msg(e)+' — confirm migration 020 is applied.',true)}
})();