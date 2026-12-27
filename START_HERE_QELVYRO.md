# QELVYRO: yahan se shuru karein (baqi purane documents se pehle yeh parhein)

## Setup
1. Supabase mein naya, khali **test** project banayen.
2. SQL Editor mein `supabase/setup_all.sql` ek dafa chalayen. Purane project par na chalayen.
3. `assets/js/config.js` mein project URL aur anon key dalein (`config.example.js` dekhein). Service-role key kabhi na dalein.
4. Supabase Auth mein Site URL aur redirect URLs set karein, email confirmation on rakhein.
5. Apne account se signup karein, phir SQL Editor mein apne aap ko admin banayen:
   `insert into public.platform_admins(user_id) select id from auth.users where email='AAP-KI-EMAIL';`
6. Plan qeematein set karein (paisa mein: Rs 1,000 = 100000):
   `update public.plans set price_paisa=100000 where id='pro';`
7. Admin panel mein payment receiver ka naam aur number dalein.

## Release se pehle check
- [ ] Signup, email confirm, login, password reset
- [ ] 7-din trial shuru hota hai
- [ ] Payment + receipt upload, admin mein receipt khulti hai
- [ ] Reject, dobara submit, approve, plan active
- [ ] Doosre account se pehle business ka data nazar nahi aata
- [ ] Mobile, desktop, light aur dark mode
- [ ] Privacy aur Terms apne business ke mutabiq (legal review)
- [ ] Support email set
- [ ] Domain milne ke baad robots.txt aur sitemap

## Jo verify nahi hua
Asli Supabase, asli email, Storage upload, Edge Functions, JazzCash gateway, deployment.

## Email (optional)
`trial-notifications` Edge Function deploy karein; secrets: CRON_SECRET, RESEND_API_KEY, SITE_URL, aur sender address (function mein naam dekhein). Isay schedule par (maslan har ghante) `Authorization: Bearer <CRON_SECRET>` ke saath POST karein.
Plans khud renew nahi hote; customer dobara payment submit karta hai.
Receipt check ke liye `verify-receipt` Edge Function bhi deploy karein.
