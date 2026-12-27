/* QELVYRO app gate: checks login + workspace + role, builds window.QV, then loads sync layer and the engine.
   Works offline: after one successful online start, the workspace opens from a cached context even with no connection. */
(function () {
  'use strict';
  var core = window.QVCore, boot = document.getElementById('boot');
  function fail(title, html, actions) {
    boot.style.display = 'flex';
    boot.innerHTML = '<div class="qv-card" style="max-width:440px;text-align:center"><h1>' + core.esc(title) + '</h1><p class="qv-mu">' + html + '</p><div class="qv-row" style="justify-content:center">' + (actions || '') + '</div></div>';
  }
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }); }
  function readCtx() { try { return JSON.parse(localStorage.getItem('qv_ctx') || 'null'); } catch (e) { return null; } }
  function storedUser() { try { var r = JSON.parse(localStorage.getItem('qv-auth') || 'null'); return r && r.user ? r.user : null; } catch (e) { return null; } }
  (async function () {
    try {
      if (!core.configured) { core.setupMissing(document.body); return; }
      var want = new URLSearchParams(location.search).get('org') || localStorage.getItem('qv_org');
      var sess = null, ctx = null, cached = readCtx(), su = storedUser();
      try { sess = await core.getSession(); } catch (e) { sess = null; }
      if (sess) {
        try {
          var ws = await core.myWorkspaces();
          var m = ws.filter(function (x) { return x.organizations.id === want; })[0];
          if (!m) { if (ws.length === 1) m = ws[0]; else { location.replace('../workspaces.html'); return; } }
          var org = m.organizations, plan = await core.client.from('plans').select('name').eq('id', org.plan_id).maybeSingle();
          /* a suspended workspace refuses every call, so do not ask; the suspended notice is shown below */
          var trial = org.status === 'active' ? await core.client.rpc('org_trial_status', { p_org: org.id }) : { data: {} };
          if (trial.error) throw trial.error;
          ctx = { orgId: org.id, orgName: org.name, status: org.status, role: m.role, planName: plan.data ? plan.data.name : org.plan_id, email: sess.user.email, userId: sess.user.id, hasAccess: org.status === 'active' && !!trial.data.has_access, trialStatus: trial.data.trial_status, trialActive: !!trial.data.trial_active, trialEndsAt: trial.data.trial_ends_at };
          try { localStorage.setItem('qv_ctx', JSON.stringify(ctx)); } catch (e) { }
        } catch (e) {
          var offline = !navigator.onLine || /fetch|network|Failed|Load failed/i.test(String(e && e.message));
          if (offline && cached && cached.userId === sess.user.id && (!want || want === cached.orgId)) ctx = cached; else throw e;
        }
      } else {
        /* no usable session: if we are offline and this device was used before, open the cached workspace */
        if (!navigator.onLine && su && cached && cached.userId === su.id && (!want || want === cached.orgId)) ctx = cached;
        else { var back = await core.requireSession('../'); if (!back) return; location.reload(); return; }
      }
      try { localStorage.setItem('qv_org', ctx.orgId); } catch (e) { }
      /* Reload once it is safe: never over typing or an open dialog; a hidden tab reloads when it returns. */
      var reloadWanted = false, reloadTimer = null;
      function tryReload() {
        if (!reloadWanted || document.hidden) return;
        var a = document.activeElement, editing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
        if (editing || document.querySelector('[role=dialog],.qv-modal-bg')) { window.clearTimeout(reloadTimer); reloadTimer = window.setTimeout(tryReload, 5000); return; }
        location.reload();
      }
      function requestReload() { reloadWanted = true; window.clearTimeout(reloadTimer); reloadTimer = window.setTimeout(tryReload, 1500); }
      document.addEventListener('visibilitychange', tryReload);
      var blocked = ctx.status !== 'active' || ctx.hasAccess === false;
      if (blocked && window.QVLive) window.QVLive.watchWorkspace(ctx.orgId, requestReload);
      if (ctx.status !== 'active') { fail('Workspace suspended', 'This workspace has been suspended by the platform operator. Contact support for help.', '<a class="qv-btn" href="../workspaces.html">Back to workspaces</a>'); return; }
      if (ctx.hasAccess === false) { fail('Your trial has ended', 'Access to this workspace is paused. Choose a paid plan to continue working. Your existing records have not been deleted.', '<a class="qv-btn pri" href="../billing.html?org=' + encodeURIComponent(ctx.orgId) + '">View plans and billing</a><a class="qv-btn" href="../workspaces.html">Back to workspaces</a>'); return; }
      if (ctx.trialActive && ctx.trialEndsAt) { var note = document.createElement('div'); note.className = 'qv-note'; note.style.cssText = 'position:relative;z-index:80;margin:8px 12px 0;padding:9px 14px;font-size:13px'; note.textContent = 'Full-access trial ends ' + new Date(ctx.trialEndsAt).toLocaleString() + '. '; var endTime = new Date(ctx.trialEndsAt).getTime(); var countdown = document.createElement('strong'); countdown.style.marginRight = '10px'; function tickTrial() { var left = Math.max(0, endTime - Date.now()); var total = Math.floor(left / 1000); var days = Math.floor(total / 86400); var hours = Math.floor((total % 86400) / 3600); var minutes = Math.floor((total % 3600) / 60); var seconds = total % 60; countdown.textContent = 'Time remaining: ' + days + 'd ' + hours + 'h ' + minutes + 'm ' + seconds + 's'; } tickTrial(); window.setInterval(tickTrial, 1000); note.appendChild(countdown); var link = document.createElement('a'); link.href = '../billing.html?org=' + encodeURIComponent(ctx.orgId); link.textContent = 'Review plans'; link.style.fontWeight = '700'; note.appendChild(link); document.body.insertBefore(note, document.body.firstChild); }
      var role = ctx.role, denyAt = 0;
      window.QV = {
        client: core.client, orgId: ctx.orgId, orgName: ctx.orgName, role: role, roleLabel: core.ROLE_LABEL[role], planName: ctx.planName,
        email: ctx.email, userId: ctx.userId, readOnly: role === 'viewer', hidden: core.HIDDEN[role] || {},
        canWrite: function (c) { return core.canWrite(role, c); },
        denied: function (c) { window.QV._denyUntil = Date.now() + 1500; if (Date.now() - denyAt < 2500) return; denyAt = Date.now(); var t = (window.QV && window.QV.toast) || function (x) { core.toast(x, true); };
          t(role === 'viewer' ? 'You have read-only access to this workspace.' : 'Your role (' + core.ROLE_LABEL[role] + ') cannot change this.', 'bad'); },
        signOut: function () { core.signOut('../index.html'); }
      };
      if (window.QVLive) window.QVLive.watchPublic(function (ev) {
        if (ev.event_type !== 'features.updated' && ev.event_type !== 'plans.updated') return;
        core.toast('Platform plan or feature settings changed. Refreshing your workspace.');
        requestReload();
      });
      if (window.QVLive) window.QVLive.watchWorkspace(ctx.orgId, function () {
        core.toast('Workspace access, plan or trial settings changed. Refreshing your workspace.');
        requestReload();
      });
      if (ctx.trialActive && ctx.trialEndsAt) { var wait = new Date(ctx.trialEndsAt).getTime() - Date.now(); if (wait > 0 && wait < 2147000000) window.setTimeout(requestReload, wait + 2000); }
      document.title = ctx.orgName + ' · QELVYRO';
      await loadScript('../assets/js/qv-sync.js');
      await loadScript('engine.js');
    } catch (e) {
      fail('QELVYRO could not start', core.esc(core.msg(e)), '<a class="qv-btn pri" href="">Try again</a>');
    }
  })();
})();
