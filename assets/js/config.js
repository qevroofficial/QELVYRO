/* QELVYRO configuration. Copy this file to config.js and fill in the two values.
   Both values are PUBLIC by design (the anon key is safe in the browser because
   Row Level Security protects the data). NEVER put a service_role key here. */
window.QV_CONFIG = {
  SUPABASE_URL: "https://yclnhbjuzbcnusdslasv.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_REA7jtAT8oMyYfKPzRR_hw_AFSw4w0J",
  PRODUCT_NAME: "QELVYRO",
  SUPPORT_EMAIL: "",            // shown on the website if set
  INVITE_EMAILS: false          // set true only after deploying the send-invitation function
};
