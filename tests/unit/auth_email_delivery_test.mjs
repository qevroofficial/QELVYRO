import fs from 'node:fs';
import assert from 'node:assert/strict';

const auth = fs.readFileSync('auth.html','utf8');
const core = fs.readFileSync('assets/js/qv-core.js','utf8');
const signup = fs.readFileSync('supabase/email-templates/confirm-signup.html','utf8');
const otp = fs.readFileSync('supabase/email-templates/magic-link.html','utf8');
const recovery = fs.readFileSync('supabase/email-templates/reset-password.html','utf8');

assert.match(auth,/signInWithOtp\(\{email:em,options:\{shouldCreateUser:false\}\}\)/);
assert.match(auth,/resetPasswordForEmail\(em\)/);
assert.match(auth,/verifyOtp\(\{email:sentTo,token:t,type:kind\}\)/);
assert.match(auth,/kind==='recovery'/);
assert.match(auth,/updateUser\(\{password:pw\}\)/);
for (const [name,template] of [['signup',signup],['otp',otp],['recovery',recovery]]) {
  assert.match(template,/\{\{ \.Token \}\}/,name+' template must contain Supabase OTP token');
}
assert.match(core,/email_address_not_authorized/);
assert.match(core,/over_email_send_rate_limit/);
assert.match(core,/custom SMTP/);
console.log('auth email OTP, recovery templates and delivery error tests passed');
