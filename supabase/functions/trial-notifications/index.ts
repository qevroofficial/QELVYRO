// Scheduled QELVYRO trial email dispatcher. Requires CRON_SECRET bearer auth.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const defaults:Record<string,{subject:string;heading:string;body_text:string;active:boolean}>={
 trial_started:{subject:"Your QELVYRO 7-day trial has started",heading:"Welcome to QELVYRO",body_text:"Your full-access trial is now active. Your trial ends {{trial_end}}.",active:true},
 trial_ending:{subject:"Your QELVYRO trial is ending soon",heading:"Your trial is ending soon",body_text:"Your full-access trial is scheduled to end {{trial_end}}. Choose a plan before expiry.",active:true},
 payment_approved:{subject:"Your QELVYRO payment was approved",heading:"Payment approved",body_text:"Your payment was verified and your plan is active.",active:true},
 payment_rejected:{subject:"Your QELVYRO payment was not approved",heading:"Payment not approved",body_text:"We could not verify your payment. See the note on your billing page and submit again.",active:true},
 payment_more_info:{subject:"We need more information about your payment",heading:"More information needed",body_text:"Please open your billing page and reply to our question.",active:true},
 plan_ending:{subject:"Your QELVYRO plan is ending soon",heading:"Time to renew",body_text:"Your plan ends {{trial_end}}. Plans do not renew automatically.",active:true},
 trial_ended:{subject:"Your QELVYRO trial has ended",heading:"Your trial has ended",body_text:"Your workspace data is retained. Choose a paid plan to restore normal workspace operations.",active:true}
};
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response("method not allowed",{status:405});
 const secret=Deno.env.get("CRON_SECRET");
 if(!secret||req.headers.get("Authorization")!==`Bearer ${secret}`)return new Response("unauthorized",{status:401});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),resend=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("MAIL_FROM");
 if(!url||!key||!resend||!from)return Response.json({error:"email dispatcher is not configured"},{status:503});
 const db=createClient(url,key);
 const queued=await db.rpc("enqueue_due_trial_notifications");
 await db.rpc("enqueue_plan_expiry_notifications");
 if(queued.error)return Response.json({error:"could not enqueue trial notifications"},{status:500});
 const templates=await db.from("platform_email_templates").select("event_type,subject,heading,body_text,active");
 const templateMap={...defaults};
 if(!templates.error)for(const t of templates.data??[])templateMap[t.event_type]=t;
 const events=await db.from("platform_notification_events").select("id,event_key,event_type,payload,attempts")
  .eq("status","queued").lte("available_at",new Date().toISOString()).order("available_at").limit(50);
 if(events.error)return Response.json({error:"could not read notification queue"},{status:500});
 let sent=0,failed=0,skipped=0;
 for(const event of events.data??[]){
  const lock=await db.from("platform_notification_events").update({status:"processing",attempts:event.attempts+1,updated_at:new Date().toISOString()})
   .eq("id",event.id).eq("status","queued").select("id").maybeSingle();
  if(lock.error||!lock.data)continue;
  const email=String(event.payload?.email??""),ends=new Date(String(event.payload?.ends_at??""));
  const date=Number.isFinite(ends.getTime())?ends.toLocaleString("en",{dateStyle:"long",timeStyle:"short",timeZone:"UTC"})+" UTC":"the scheduled end of your trial";
  const template=templateMap[event.event_type];
  if(!template||!template.active){await db.from("platform_notification_events").update({status:"skipped",last_error:"Template disabled or unsupported",updated_at:new Date().toISOString()}).eq("id",event.id);skipped++;continue;}
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){await db.from("platform_notification_events").update({status:"failed",last_error:"Invalid recipient",updated_at:new Date().toISOString()}).eq("id",event.id);failed++;continue;}
  const body=String(template.body_text).replace(/\{\{trial_end\}\}/g,date);
  const site=(Deno.env.get("SITE_URL")??"").replace(/\/+$/,"");
  const html=`<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172033"><h1>${esc(String(template.heading))}</h1><p>${esc(body)}</p><p><a href="${esc(site)}/billing.html">Review plans and billing</a></p><p style="color:#687386;font-size:12px">QELVYRO transactional notification</p></div>`;
  try{
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${resend}`,"Content-Type":"application/json","Idempotency-Key":event.event_key},body:JSON.stringify({from,to:[email],subject:template.subject,html})});
   if(!response.ok)throw new Error("Email provider returned "+response.status);
   await db.from("platform_notification_events").update({status:"sent",last_error:"",updated_at:new Date().toISOString()}).eq("id",event.id);sent++;
  }catch(_error){
   await db.from("platform_notification_events").update({status:event.attempts+1>=5?"failed":"queued",last_error:"Provider delivery failed",updated_at:new Date().toISOString(),available_at:new Date(Date.now()+Math.min(360,2**(event.attempts+1))*60000).toISOString()}).eq("id",event.id);failed++;
  }
 }
 return Response.json({queued:queued.data??0,processed:sent+failed+skipped,sent,failed,skipped});
});
