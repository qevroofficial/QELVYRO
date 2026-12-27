/* QELVYRO shared client: Supabase client, session helpers, role rules, small UI helpers. */
(function () {
  'use strict';
  /* Site root, derived from this script's own address so sub-folder deployments keep working. */
  var ROOT = String((document.currentScript && document.currentScript.src) || '').replace(/assets\/js\/qv-core\.js.*$/, '') || '/';
  var C = window.QV_CONFIG || {};
  var configured = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && /^https:\/\//.test(C.SUPABASE_URL));
  var client = null;
  if (configured && window.supabase && window.supabase.createClient) {
    client = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'qv-auth' }
    });
  }

  /* Role rules. MUST match public.can_write / public.can_read in supabase/migrations/002_functions.sql.
     The database is the real enforcement; this only shapes the interface. */
  var ROLE_LABEL = { owner: 'Owner', admin: 'Admin', manager: 'Manager', staff: 'Staff', accountant: 'Accountant', viewer: 'Viewer' };
  var ROLE_DESC = {
    owner: 'Full control, billing plan, can delete the workspace',
    admin: 'Manages settings, members and all records',
    manager: 'Works with all records; cannot open Settings or manage members',
    staff: 'Sales, customers, stock, appointments; no expenses or reports',
    accountant: 'Invoices, payments, expenses and customers',
    viewer: 'Read-only access'
  };
  var ALL = ['customers', 'items', 'invoices', 'quotations', 'payments', 'expenses', 'stockMoves', 'appointments', 'projects', 'cases', 'meta'];
  var WRITE = {
    owner: ALL, admin: ALL, manager: ALL,
    staff: ['customers', 'items', 'invoices', 'quotations', 'payments', 'stockMoves', 'appointments', 'projects', 'cases', 'meta'],
    accountant: ['customers', 'invoices', 'quotations', 'payments', 'expenses', 'stockMoves', 'meta'],
    viewer: []
  };
  var HIDDEN = {
    owner: {}, admin: {}, manager: { settings: 1 }, staff: { settings: 1, reports: 1, expenses: 1 },
    accountant: { settings: 1 }, viewer: { settings: 1 }
  };
  function canWrite(role, coll) { return (WRITE[role] || []).indexOf(coll) >= 0; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function msg(e) {
    var m = e && (e.message || e.error_description || e.msg) || String(e || 'Something went wrong');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Cannot reach the server. Check your internet connection and try again.';
    if (/Invalid login credentials/i.test(m)) return 'Email or password is incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the confirmation link.';
    if (/User already registered/i.test(m)) return 'An account with this email already exists. Try signing in.';
    if (/email_address_not_authorized|Email address not authorized/i.test(m)) return 'QELVYRO email delivery is not enabled for this recipient yet. The site owner must configure custom SMTP in Supabase Authentication settings.';
    if (/over_email_send_rate_limit|email rate limit exceeded/i.test(m)) return 'The email sending limit has been reached. Please wait, or ask the site owner to configure custom SMTP in Supabase.';
    if (/smtp|email provider|sending email|mail service/i.test(m)) return 'The email provider could not send this message. Please try again later; if it continues, contact QELVYRO support.';
    if (/rate limit|too many requests|429/i.test(m)) return 'Too many attempts. Wait at least 60 seconds before requesting another code.';
    if (/invalid.*(otp|token)|token.*(invalid|expired)|otp_expired|otp_disabled/i.test(m)) return 'That verification code is incorrect or has expired. Request a new code and try again.';
    if (/factor.*(not found|not verified)|no verified.*factor/i.test(m)) return 'No verified authenticator was found for this account. Contact the platform owner to recover MFA access.';
    if (/a.?l.?2|aal2|assurance level/i.test(m)) return 'Complete the authenticator check first. Your account needs a verified two-factor session before this change can be saved.';
    if (/password should be at least|weak password|password.*(short|weak)/i.test(m)) return 'Choose a stronger password with at least 8 characters.';
    if (/user not found|signup is disabled|signups not allowed/i.test(m)) return 'We could not complete that account action. Check the details or contact QELVYRO support.';
    if (/email.*(invalid|format)|invalid email/i.test(m)) return 'Enter a valid email address, such as name@example.com.';
    if (/network|fetch|timeout|offline/i.test(m)) return 'Connection interrupted. Check your internet and try again.';
    if (/challenge.*(expired|not found)|factor.*challenge/i.test(m)) return 'This verification request has expired. Return to sign-in and start a new verification.';
    return 'We could not complete that request. Please try again. If the problem continues, contact QELVYRO support.';

  }
  function toast(text, bad) {
    var h = document.getElementById('qv-toasts');
    if (!h) { h = document.createElement('div'); h.id = 'qv-toasts'; h.setAttribute('role', 'status'); h.setAttribute('aria-live', 'polite'); document.body.appendChild(h); }
    var t = document.createElement('div'); t.className = 'qv-toast' + (bad ? ' bad' : ''); t.textContent = text; h.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, bad ? 6000 : 3200);
  }
  function setupMissing(root) {
    (root || document.body).innerHTML = '<div class="qv-center"><div class="qv-card" style="max-width:520px"><h1>Setup needed</h1><p>QELVYRO is not connected to a Supabase project yet.</p><p class="qv-mu">Open <code>assets/js/config.js</code>, paste your Supabase project URL and anon key, then upload the files again. The step-by-step guide is in the setup document (QELVYRO_Setup_Guide.docx).</p></div></div>';
  }
  async function getSession() { if (!client) return null; var r = await client.auth.getSession(); return r.data && r.data.session || null; }
  async function requireSession(back) {
    var isAdminPage = location.pathname.indexOf('/admin/') >= 0 && location.pathname.indexOf('/admin/login.html') < 0;
    var s = await getSession();
    if (!s) {
      if (isAdminPage) { location.replace('login.html'); return null; }
      var parts = location.pathname.split('/'), file = parts.pop() || 'index.html', dir = back ? (parts.pop() + '/') : '';
      location.replace(back + 'auth.html?next=' + encodeURIComponent(dir + file + location.search)); return null;
    }
    /* Every protected admin page revalidates the server-side owner session. */
    if (isAdminPage && location.pathname.indexOf('/admin/mfa.html') < 0) {
      var owner = await client.rpc('am_i_platform_admin');
      if (owner.error || owner.data !== true) {
        await client.auth.signOut();
        location.replace('login.html');
        return null;
      }
    }
    return s;
  }
  function safeNext(n, fallback) { return (n && /^[a-zA-Z0-9_\-\/\.]+(\?[a-zA-Z0-9_\-=&%\.]*)?$/.test(n) && n.indexOf('//') < 0 && n.indexOf('..') < 0) ? n : fallback; }
  async function signOut(to) {
    if (client && location.pathname.indexOf('/admin/') >= 0) {
      try { await client.rpc('platform_owner_end_session'); } catch (e) { }
    }
    try { if (client) await client.auth.signOut(); } catch (e) { }
    try { localStorage.removeItem('qv_org'); localStorage.removeItem('qv_ctx'); } catch (e) { }
    location.href = to || '/';
  }
  async function myWorkspaces() {
    var r = await client.from('memberships').select('role, organizations(id,name,status,plan_id,created_at)').order('created_at', { ascending: true });
    if (r.error) throw r.error;
    return (r.data || []).filter(function (m) { return m.organizations; });
  }
  function themeInit() {
    var t = null; try { t = localStorage.getItem('qv_theme'); } catch (e) { }
    document.documentElement.setAttribute('data-theme', t || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  }
  function toggleTheme() {
    var n = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', n); try { localStorage.setItem('qv_theme', n); } catch (e) { }
  }
  themeInit();
  function applyBrandConfig() {
    if (!client) return;
    client.rpc('get_public_brand_config').then(function (r) {
      if (r.error || !r.data) return;
      var b = r.data, root = document.documentElement;
      var hasTheme = false; try { hasTheme = !!localStorage.getItem('qv_theme'); } catch (e) {}
      if (!hasTheme && ['light','dark'].includes(b.theme_default)) root.setAttribute('data-theme', b.theme_default);
      if (/^#[0-9A-Fa-f]{6}$/.test(b.primary || '')) root.style.setProperty('--qv-vio', b.primary);
      if (/^#[0-9A-Fa-f]{6}$/.test(b.primary_dark || '')) root.style.setProperty('--qv-vio-d', b.primary_dark);
      if (b.font === 'manrope') root.style.setProperty('--qv-font', '"Manrope",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif');
      else if (b.font === 'system') root.style.setProperty('--qv-font', 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif');
      else if (b.font === 'inter') root.style.setProperty('--qv-font', 'Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif');
      root.style.setProperty('--qv-r', b.radius === 'compact' ? '8px' : b.radius === 'rounded' ? '20px' : '14px');
      if (typeof b.product_name === 'string' && b.product_name.length >= 2 && b.product_name.length <= 40) {
        document.querySelectorAll('.qv-logo').forEach(function (el) { Array.from(el.childNodes).forEach(function (node) { if (node.nodeType === 3 && node.textContent.trim()) node.textContent = b.product_name + ' '; }); });
      }
      var dark = root.getAttribute('data-theme') === 'dark';
      var logo = dark ? b.logo_dark : b.logo_light;
      if (logo && /^assets\/img\/[A-Za-z0-9._/-]+$/.test(logo) && logo.indexOf('..') < 0) {
        document.querySelectorAll('.qv-logo img').forEach(function (img) { img.src = ROOT + logo; });
      }
      
    }).catch(function () {});
  }
  applyBrandConfig();

  /* Shared realtime event bus. Database RLS decides who can receive platform events. */
  var liveChannels = [], resyncers = [];
  /* Realtime does not replay what happened while disconnected, so remember the last event id and
     fetch anything newer after a reconnect or when the tab returns. Events are delivered once. */
  function liveFeed(name, column, value, accept, handler) {
    var seen = {}, last = null, busy = false;
    function deliver(ev) {
      if (!ev || !accept(ev)) return;
      if (ev.id != null) { if (seen[ev.id]) return; seen[ev.id] = 1; if (last !== null && ev.id > last) last = ev.id; }
      handler(ev);
    }
    function query() { return client.from('platform_change_events').select('*').eq(column, value); }
    async function catchUp() {
      if (busy) return; busy = true;
      try {
        if (last === null) {
          var first = await query().order('id', { ascending: false }).limit(20);
          if (!first.error) { last = 0; (first.data || []).forEach(function (e) { seen[e.id] = 1; if (e.id > last) last = e.id; }); }
        } else {
          /* small overlap: ids can become visible slightly out of order; "seen" removes repeats */
          var more = await query().gt('id', Math.max(0, last - 20)).order('id', { ascending: true }).limit(100);
          if (!more.error) (more.data || []).forEach(deliver);
        }
      } catch (e) { /* offline: the next reconnect tries again */ }
      finally { busy = false; }
    }
    var ch = client.channel(name).on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'platform_change_events', filter: column + '=eq.' + value
    }, function (payload) { if (payload) deliver(payload.new); }).subscribe(function (status) { if (status === 'SUBSCRIBED') catchUp(); });
    liveChannels.push(ch); resyncers.push(catchUp);
    return ch;
  }
  function watchChanges(audience, handler) {
    if (!client || typeof handler !== 'function') return null;
    return liveFeed('qv-' + audience + '-' + Date.now() + '-' + Math.floor(Math.random() * 100000), 'audience', audience, function () { return true; }, handler);
  }
  function resync() { if (!document.hidden) resyncers.forEach(function (f) { f(); }); }
  if (typeof window.addEventListener === 'function') { window.addEventListener('online', resync); document.addEventListener('visibilitychange', resync); }
  window.QVLive = {
    watchPublic: function (handler) { return watchChanges('public', handler); },
    watchPlatform: function (handler) { return watchChanges('platform', handler); },
    watchWorkspace: function (orgId, handler) {
      if (!client || !orgId || typeof handler !== 'function') return null;
      return liveFeed('qv-workspace-' + orgId + '-' + Date.now(), 'org_id', orgId, function (e) { return e.audience === 'workspace'; }, handler);
    },
    closeAll: function () { liveChannels.forEach(function (ch) { try { client.removeChannel(ch); } catch (e) {} }); liveChannels = []; resyncers = []; }
  };
  if (client && window.QVLive) {
    window.QVLive.watchPublic(function (event) {
      if (event.event_type === 'brand.updated') applyBrandConfig();
    });
  }

  window.QVCore = { config: C, configured: configured, client: client, ROLE_LABEL: ROLE_LABEL, ROLE_DESC: ROLE_DESC, WRITE: WRITE, HIDDEN: HIDDEN, canWrite: canWrite,
    esc: esc, $: $, msg: msg, toast: toast, setupMissing: setupMissing, getSession: getSession, requireSession: requireSession, safeNext: safeNext,
    signOut: signOut, myWorkspaces: myWorkspaces, toggleTheme: toggleTheme };
})();
