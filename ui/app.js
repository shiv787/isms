(function () {
  'use strict';

  // -------------------------------------------------------------------------
  // i18n
  // -------------------------------------------------------------------------
  const state = {
    user: null,
    lang: localStorage.getItem('isms_lang') || (navigator.language || 'en').slice(0, 2),
    dict: {},
    route: null
  };
  if (!['en', 'de', 'fr', 'nl'].includes(state.lang)) state.lang = 'en';

  async function loadLang(lang) {
    try {
      const r = await fetch(`/ui/i18n/${lang}.json`);
      state.dict = r.ok ? await r.json() : {};
      state.lang = lang;
      localStorage.setItem('isms_lang', lang);
      applyI18n();
    } catch { state.dict = {}; }
  }

  const t = (k) => state.dict[k] || k;

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (state.dict[k]) el.textContent = state.dict[k];
    });
  }

  // -------------------------------------------------------------------------
  // HTTP
  // -------------------------------------------------------------------------
  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    let body = opts.body;
    if (body && typeof body === 'object' && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const r = await fetch(path, { credentials: 'same-origin', ...opts, headers, body });
    if (r.status === 401) { location.replace('/ui/login.html'); throw new Error('unauthorized'); }
    let data;
    try { data = await r.json(); } catch { data = null; }
    if (!r.ok) { const err = new Error((data && data.error) || r.statusText); err.status = r.status; err.data = data; throw err; }
    return data;
  }

  // -------------------------------------------------------------------------
  // Toasts
  // -------------------------------------------------------------------------
  function toast(msg, kind = '') {
    const host = document.getElementById('toast-host');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  // -------------------------------------------------------------------------
  // Modal
  // -------------------------------------------------------------------------
  function modal({ title, fields, onSave, initial = {} }) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <h2>${escapeHtml(title)}</h2>
        <form id="m-form"></form>
        <div class="modal-actions">
          <button type="button" class="secondary" id="m-cancel">${escapeHtml(t('app.cancel'))}</button>
          <button type="submit" form="m-form">${escapeHtml(t('app.save'))}</button>
        </div>
      </div>
    `;
    const form = wrap.querySelector('#m-form');
    for (const f of fields) {
      const row = document.createElement('div');
      row.className = 'row';
      const id = `m-${f.name}`;
      const v = initial[f.name] ?? f.default ?? '';
      const lbl = `<label for="${id}">${escapeHtml(f.label)}</label>`;
      let input = '';
      if (f.type === 'textarea') {
        input = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 4}">${escapeHtml(v)}</textarea>`;
      } else if (f.type === 'select') {
        const opts = (f.options || []).map((o) => `<option value="${escapeHtml(o)}"${o === v ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('');
        input = `<select id="${id}" name="${f.name}">${opts}</select>`;
      } else {
        input = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${escapeHtml(v)}" ${f.required ? 'required' : ''} />`;
      }
      row.innerHTML = lbl + input;
      form.appendChild(row);
    }
    document.body.appendChild(wrap);
    wrap.querySelector('#m-cancel').addEventListener('click', () => wrap.remove());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const obj = Object.fromEntries(fd.entries());
      try { await onSave(obj); wrap.remove(); }
      catch (err) { toast(err.message, 'error'); }
    });
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  }

  function pill(value) {
    const cls = String(value || '').toLowerCase().replace(/\s+/g, '-');
    return `<span class="pill ${cls}">${escapeHtml(value || '—')}</span>`;
  }

  // -------------------------------------------------------------------------
  // Router
  // -------------------------------------------------------------------------
  const routes = {};
  function register(name, render) { routes[name] = render; }

  async function navigate() {
    const hash = location.hash.slice(2) || 'dashboard';
    const [name, ...params] = hash.split('/');
    state.route = name;
    document.querySelectorAll('#primary-nav a, .sidebar a').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === `#/${name}`);
    });
    const view = document.getElementById('view');
    view.innerHTML = `<p class="muted">${escapeHtml(t('app.loading'))}…</p>`;
    const fn = routes[name] || routes.dashboard;
    try { await fn(view, params); }
    catch (e) { view.innerHTML = `<p class="error">${escapeHtml(e.message)}</p>`; }
  }

  window.addEventListener('hashchange', navigate);

  // -------------------------------------------------------------------------
  // Chrome
  // -------------------------------------------------------------------------
  const NAV = [
    ['dashboard', 'nav.dashboard'],
    ['templates', 'nav.templates'],
    ['soa', 'nav.soa'],
    ['risks', 'nav.risks'],
    ['goals', 'nav.goals'],
    ['assets', 'nav.assets'],
    ['suppliers', 'nav.suppliers'],
    ['training', 'nav.training'],
    ['legal', 'nav.legal'],
    ['governance', 'nav.governance'],
    ['bcm', 'nav.bcm'],
    ['gdpr', 'nav.gdpr'],
    ['findings', 'nav.findings'],
    ['acknowledgements', 'nav.acknowledgements'],
    ['calendar', 'nav.calendar'],
    ['reports', 'nav.reports'],
    ['guidance', 'nav.guidance'],
    ['admin', 'nav.admin'],
    ['trash', 'nav.trash']
  ];

  function renderChrome() {
    // Top nav: just dashboard / search.
    document.getElementById('primary-nav').innerHTML = `
      <a href="#/dashboard">${escapeHtml(t('nav.dashboard'))}</a>
      <input id="global-search" class="search" placeholder="${escapeHtml(t('app.search'))}" />
    `;
    document.getElementById('global-search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') location.hash = `#/search/${encodeURIComponent(e.target.value)}`;
    });

    document.getElementById('sidebar').innerHTML = NAV
      .map(([href, key]) => `<a href="#/${href}">${escapeHtml(t(key))}</a>`)
      .join('');

    document.getElementById('user-chip').innerHTML = state.user
      ? `<select id="lang-pick">${['en','de','fr','nl'].map((l) => `<option value="${l}"${l === state.lang ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select>
         <span>${escapeHtml(state.user.email)}</span>
         <button class="secondary" id="logout-btn">${escapeHtml(t('app.logout'))}</button>`
      : '';
    const logout = document.getElementById('logout-btn');
    if (logout) logout.addEventListener('click', async () => { await api('/logout'); location.replace('/ui/login.html'); });
    const langPick = document.getElementById('lang-pick');
    if (langPick) langPick.addEventListener('change', () => loadLang(langPick.value).then(renderChrome).then(navigate));
  }

  // -------------------------------------------------------------------------
  // Views
  // -------------------------------------------------------------------------

  register('dashboard', async (root) => {
    const data = await api('/dashboard');
    root.innerHTML = `<h1>${escapeHtml(t('nav.dashboard'))}</h1><div class="card-grid"></div>`;
    const grid = root.querySelector('.card-grid');
    for (const [k, v] of Object.entries(data.counts || {})) {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `<div class="metric">${v}</div><div class="metric-label">${escapeHtml(k)}</div>`;
      grid.appendChild(card);
    }
  });

  register('templates', async (root) => {
    const rows = await api('/templates');
    const types = ['policy', 'procedure', 'release', 'incident', 'soa', 'standard'];
    root.innerHTML = `
      <h1>${escapeHtml(t('nav.templates'))}</h1>
      <div class="toolbar">
        <button id="new-tpl">+ ${escapeHtml(t('app.create'))}</button>
      </div>
      <table class="data">
        <thead><tr><th>Type</th><th>Title</th><th>Status</th><th>Version</th><th>${escapeHtml(t('app.owner'))}</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr><td>${escapeHtml(r.type)}</td><td>${escapeHtml(r.title)}</td><td>${pill(r.status)}</td><td>${r.version || 1}</td><td>${escapeHtml(r.owner || '')}</td></tr>
        `).join('')}</tbody>
      </table>
    `;
    document.getElementById('new-tpl').addEventListener('click', () => modal({
      title: 'New template',
      fields: [
        { name: 'type', label: 'Type', type: 'select', options: types, required: true },
        { name: 'title', label: 'Title', required: true },
        { name: 'body', label: 'Body', type: 'textarea' },
        { name: 'status', label: 'Status', type: 'select', options: ['draft', 'review', 'approved', 'retired'], default: 'draft' }
      ],
      onSave: async (form) => { await api('/template', { method: 'POST', body: form }); toast('Template created', 'ok'); navigate(); }
    }));
  });

  register('soa', async (root) => {
    const [rows, summary] = await Promise.all([api('/soa'), api('/soa/summary').catch(() => [])]);
    root.innerHTML = `
      <h1>${escapeHtml(t('nav.soa'))}</h1>
      <div class="card-grid">
        ${summary.map((s) => `<div class="card"><div class="metric">${s.coverage}%</div><div class="metric-label">${escapeHtml(s.framework)} (${s.implemented}/${s.total})</div></div>`).join('')}
      </div>
      <div class="toolbar"><a class="secondary" href="/soa/export">${escapeHtml(t('app.actions'))}: CSV</a></div>
      <table class="data">
        <thead><tr><th>${escapeHtml(t('soa.framework'))}</th><th>${escapeHtml(t('soa.ref'))}</th><th>${escapeHtml(t('soa.title'))}</th><th>${escapeHtml(t('app.status'))}</th></tr></thead>
        <tbody>${rows.map((c) => `<tr data-id="${escapeHtml(c.id)}"><td>${escapeHtml(c.framework)}</td><td>${escapeHtml(c.ref)}</td><td>${escapeHtml(c.title)}</td><td>${pill(c.status)}</td></tr>`).join('')}</tbody>
      </table>
    `;
    root.querySelectorAll('tbody tr').forEach((tr) => tr.addEventListener('click', () => {
      const id = tr.getAttribute('data-id');
      const c = rows.find((r) => r.id === id);
      modal({
        title: `${c.framework} ${c.ref}`,
        fields: [
          { name: 'status', label: 'Status', type: 'select', options: ['planned', 'in-progress', 'implemented', 'not-applicable'], default: c.status },
          { name: 'owner', label: 'Owner', default: c.owner || '' }
        ],
        initial: c,
        onSave: async (form) => { await api(`/soa/${id}`, { method: 'PUT', body: form }); toast('Updated', 'ok'); navigate(); }
      });
    }));
  });

  register('risks', async (root) => {
    const [rows, summary] = await Promise.all([api('/risks'), api('/risks/summary').catch(() => ({}))]);
    root.innerHTML = `
      <h1>${escapeHtml(t('nav.risks'))}</h1>
      <div class="card-grid">
        <div class="card"><div class="metric">${summary.total || 0}</div><div class="metric-label">Total</div></div>
        ${Object.entries(summary.byStatus || {}).map(([k, v]) => `<div class="card"><div class="metric">${v}</div><div class="metric-label">${escapeHtml(k)}</div></div>`).join('')}
      </div>
      <div class="toolbar"><button id="new-risk">+ ${escapeHtml(t('app.create'))}</button></div>
      <table class="data">
        <thead><tr><th>Title</th><th>${escapeHtml(t('risk.impact'))}</th><th>${escapeHtml(t('risk.likelihood'))}</th><th>${escapeHtml(t('risk.score'))}</th><th>${escapeHtml(t('app.status'))}</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.impact || '')}</td><td>${escapeHtml(r.likelihood || '')}</td><td>${r.score || 0}</td><td>${pill(r.status)}</td></tr>`).join('')}</tbody>
      </table>
    `;
    document.getElementById('new-risk').addEventListener('click', () => modal({
      title: 'New risk',
      fields: [
        { name: 'title', label: 'Title', required: true },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'category', label: 'Category', type: 'select', options: ['Operational', 'Information Security', 'Compliance', 'Financial', 'Reputational'] },
        { name: 'impact', label: 'Impact', type: 'select', options: ['Low', 'Medium', 'High', 'Critical'] },
        { name: 'likelihood', label: 'Likelihood', type: 'select', options: ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'] }
      ],
      onSave: async (form) => { await api('/risks', { method: 'POST', body: form }); toast('Risk created', 'ok'); navigate(); }
    }));
  });

  // Simpler list+create views for the rest
  function makeCrudView(routeName, basePath, label, fields, summaryPath) {
    register(routeName, async (root) => {
      const rows = await api(basePath);
      const summary = summaryPath ? await api(summaryPath).catch(() => null) : null;
      root.innerHTML = `<h1>${escapeHtml(t(label))}</h1>` +
        (summary ? `<div class="card-grid">${Object.entries(summary).filter(([k]) => k !== 'byStatus' && k !== 'byCriticality' && k !== 'byTier').map(([k, v]) => `<div class="card"><div class="metric">${typeof v === 'number' ? v : ''}</div><div class="metric-label">${escapeHtml(k)}</div></div>`).join('')}</div>` : '') +
        `<div class="toolbar"><button id="new-x">+ ${escapeHtml(t('app.create'))}</button></div>` +
        `<table class="data"><thead><tr>${fields.map((f) => `<th>${escapeHtml(f.label)}</th>`).join('')}</tr></thead><tbody>${
          rows.map((r) => `<tr>${fields.map((f) => `<td>${f.render ? f.render(r) : escapeHtml(r[f.name] || '')}</td>`).join('')}</tr>`).join('')
        }</tbody></table>`;
      document.getElementById('new-x').addEventListener('click', () => modal({
        title: `New ${routeName}`,
        fields: fields.filter((f) => !f.computed).map((f) => ({ name: f.name, label: f.label, type: f.type, options: f.options, required: f.required })),
        onSave: async (form) => { await api(basePath, { method: 'POST', body: form }); toast('Created', 'ok'); navigate(); }
      }));
    });
  }

  makeCrudView('goals', '/goals', 'nav.goals',
    [
      { name: 'title', label: 'Title', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'owner', label: 'Owner' },
      { name: 'status', label: 'Status', type: 'select', options: ['open', 'in-progress', 'closed'] }
    ], '/goals/summary'
  );

  makeCrudView('assets', '/assets', 'nav.assets',
    [
      { name: 'name', label: 'Name', required: true },
      { name: 'kind', label: 'Kind', type: 'select', options: ['hardware', 'software', 'data', 'service'] },
      { name: 'criticality', label: 'Criticality', type: 'select', options: ['Low', 'Medium', 'High', 'Critical'] },
      { name: 'owner', label: 'Owner' }
    ], '/assets/summary'
  );

  makeCrudView('suppliers', '/suppliers', 'nav.suppliers',
    [
      { name: 'name', label: 'Name', required: true },
      { name: 'tier', label: 'Tier', type: 'select', options: ['Tier 1', 'Tier 2', 'Tier 3'] },
      { name: 'contact', label: 'Contact' },
      { name: 'status', label: 'Status', type: 'select', options: ['active', 'inactive'] }
    ], '/suppliers/summary'
  );

  makeCrudView('training', '/training', 'nav.training',
    [
      { name: 'title', label: 'Title', required: true },
      { name: 'audience', label: 'Audience' },
      { name: 'dueAt', label: 'Due', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['pending', 'completed'] }
    ], '/training/summary'
  );

  register('legal', async (root) => {
    const [contracts, ndas, policies] = await Promise.all([
      api('/legal/contracts'), api('/legal/ndas'), api('/legal/policies')
    ]);
    root.innerHTML = `<h1>${escapeHtml(t('nav.legal'))}</h1>
      <h2>Contracts</h2>
      <table class="data"><thead><tr><th>Title</th><th>Party</th><th>Expires</th></tr></thead>
        <tbody>${contracts.map((c) => `<tr><td>${escapeHtml(c.title || '')}</td><td>${escapeHtml(c.party || '')}</td><td>${escapeHtml(c.expiresAt || '')}</td></tr>`).join('')}</tbody></table>
      <h2>NDAs</h2>
      <table class="data"><thead><tr><th>Title</th><th>Party</th></tr></thead>
        <tbody>${ndas.map((n) => `<tr><td>${escapeHtml(n.title || '')}</td><td>${escapeHtml(n.party || '')}</td></tr>`).join('')}</tbody></table>
      <h2>Policies</h2>
      <table class="data"><thead><tr><th>Title</th></tr></thead>
        <tbody>${policies.map((p) => `<tr><td>${escapeHtml(p.title || '')}</td></tr>`).join('')}</tbody></table>`;
  });

  register('governance', async (root) => {
    const summary = await api('/governance/summary');
    const reviews = await api('/reviews');
    root.innerHTML = `<h1>${escapeHtml(t('nav.governance'))}</h1>
      <div class="card-grid">
        ${Object.entries(summary).map(([k, v]) => `<div class="card"><div class="metric">${v}</div><div class="metric-label">${escapeHtml(k)}</div></div>`).join('')}
      </div>
      <h2>Reviews</h2>
      <table class="data"><thead><tr><th>Title</th><th>Due</th><th>Status</th></tr></thead>
        <tbody>${reviews.map((r) => `<tr><td>${escapeHtml(r.title || '')}</td><td>${escapeHtml(r.dueAt || '')}</td><td>${pill(r.status)}</td></tr>`).join('')}</tbody></table>`;
  });

  register('bcm', async (root) => {
    const summary = await api('/bcm/summary');
    root.innerHTML = `<h1>${escapeHtml(t('nav.bcm'))}</h1>
      <div class="card-grid">${Object.entries(summary).map(([k, v]) => `<div class="card"><div class="metric">${v}</div><div class="metric-label">${escapeHtml(k)}</div></div>`).join('')}</div>`;
  });

  register('gdpr', async (root) => {
    const d = await api('/gdpr/dashboard');
    root.innerHTML = `<h1>${escapeHtml(t('nav.gdpr'))}</h1>
      <div class="card-grid">
        ${Object.entries(d).filter(([k]) => k !== 'breachTimer').map(([k, v]) => `<div class="card"><div class="metric">${typeof v === 'number' ? v : '—'}</div><div class="metric-label">${escapeHtml(k)}</div></div>`).join('')}
      </div>
      <h2>${escapeHtml(t('gdpr.breachTimer'))}</h2>
      <table class="data"><thead><tr><th>Subject</th><th>${escapeHtml(t('gdpr.hoursRemaining'))}</th></tr></thead>
        <tbody>${(d.breachTimer || []).map((b) => `<tr><td>${escapeHtml(b.subject || '')}</td><td>${b.hoursRemaining}</td></tr>`).join('')}</tbody></table>`;
  });

  register('findings', async (root) => {
    const rows = await api('/findings');
    root.innerHTML = `<h1>${escapeHtml(t('nav.findings'))}</h1>
      <table class="data"><thead><tr><th>Title</th><th>Severity</th><th>Status</th></tr></thead>
        <tbody>${rows.map((f) => `<tr><td>${escapeHtml(f.title || '')}</td><td>${escapeHtml(f.severity || '')}</td><td>${pill(f.status)}</td></tr>`).join('')}</tbody></table>`;
  });

  register('acknowledgements', async (root) => {
    const rows = await api('/acknowledgements');
    root.innerHTML = `<h1>${escapeHtml(t('nav.acknowledgements'))}</h1>
      <table class="data"><thead><tr><th>Policy</th><th>Audience</th><th>Due</th></tr></thead>
        <tbody>${rows.map((a) => `<tr><td>${escapeHtml(a.policyId)}</td><td>${(a.audience || []).length}</td><td>${escapeHtml(a.dueAt || '')}</td></tr>`).join('')}</tbody></table>`;
  });

  register('calendar', async (root) => {
    const rows = await api('/calendar');
    root.innerHTML = `<h1>${escapeHtml(t('nav.calendar'))}</h1>
      <table class="data"><thead><tr><th>When</th><th>Kind</th><th>Title</th></tr></thead>
        <tbody>${rows.map((e) => `<tr><td>${escapeHtml(e.when)}</td><td>${escapeHtml(e.kind)}</td><td>${escapeHtml(e.title)}</td></tr>`).join('')}</tbody></table>`;
  });

  register('reports', async (root) => {
    const compliance = await api('/reports/compliance');
    const fw = await api('/reports/framework');
    root.innerHTML = `<h1>${escapeHtml(t('nav.reports'))}</h1>
      <div class="card-grid">
        <div class="card"><div class="metric">${compliance.coverage}%</div><div class="metric-label">${escapeHtml(t('soa.coverage'))}</div></div>
        <div class="card"><div class="metric">${compliance.implemented}/${compliance.applicable}</div><div class="metric-label">Implemented / Applicable</div></div>
      </div>
      <h2>Framework coverage</h2>
      <table class="data"><thead><tr><th>${escapeHtml(t('soa.framework'))}</th><th>Implemented</th><th>Total</th><th>${escapeHtml(t('soa.coverage'))}</th></tr></thead>
        <tbody>${fw.map((f) => `<tr><td>${escapeHtml(f.framework)}</td><td>${f.implemented}</td><td>${f.total}</td><td>${f.coverage}%</td></tr>`).join('')}</tbody></table>
      <p><a href="/reports/export/csv?report=gap">Download gap report CSV</a></p>`;
  });

  register('guidance', async (root) => {
    const rows = await api('/guidance');
    root.innerHTML = `<h1>${escapeHtml(t('nav.guidance'))}</h1>
      <div class="toolbar"><input id="g-q" class="search" placeholder="${escapeHtml(t('app.search'))}" /></div>
      <div id="g-list">${rows.map((g) => `<div class="card"><h3>${escapeHtml(g.title)}</h3><p>${escapeHtml(g.body || '')}</p></div>`).join('')}</div>`;
    document.getElementById('g-q').addEventListener('input', async (e) => {
      const r = await api(`/guidance?q=${encodeURIComponent(e.target.value)}`);
      document.getElementById('g-list').innerHTML = r.map((g) => `<div class="card"><h3>${escapeHtml(g.title)}</h3><p>${escapeHtml(g.body || '')}</p></div>`).join('');
    });
  });

  register('admin', async (root) => {
    const dashboard = await api('/dashboard');
    const users = await api('/admin/users');
    root.innerHTML = `<h1>${escapeHtml(t('nav.admin'))}</h1>
      <h2>${escapeHtml(t('admin.users'))}</h2>
      <div class="toolbar"><button id="new-u">+ ${escapeHtml(t('app.create'))}</button></div>
      <table class="data"><thead><tr><th>Email</th><th>Roles</th><th>Entity</th></tr></thead>
        <tbody>${users.map((u) => `<tr><td>${escapeHtml(u.email)}</td><td>${escapeHtml((u.roles || []).join(', '))}</td><td>${escapeHtml(u.entity || '')}</td></tr>`).join('')}</tbody></table>
      <h2>${escapeHtml(t('admin.audit'))}</h2>
      <p><a href="#/audit">View audit log</a></p>
      <h2>${escapeHtml(t('admin.export'))}</h2>
      <p><a href="/admin/export">Download JSON export</a></p>
      <h2>2FA</h2>
      <button id="enable-2fa" class="secondary">${escapeHtml(t('2fa.enable'))}</button>
      <div id="qr-host"></div>`;
    document.getElementById('new-u').addEventListener('click', () => modal({
      title: 'New user',
      fields: [
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'password', label: 'Password', type: 'password', required: true },
        { name: 'roles', label: 'Role', type: 'select', options: ['reader', 'editor', 'contentowner', 'auditor', 'admin'] }
      ],
      onSave: async (form) => {
        form.roles = [form.roles];
        await api('/admin/users', { method: 'POST', body: form });
        toast('User created', 'ok'); navigate();
      }
    }));
    document.getElementById('enable-2fa').addEventListener('click', async () => {
      const r = await window.qr2fa.begin();
      document.getElementById('qr-host').innerHTML = `
        <p>Scan the QR with your authenticator app, then enter a code:</p>
        <img src="${r.qrDataUrl}" alt="QR code" />
        <div><input id="totp-token" placeholder="123456" /><button id="verify-2fa">${escapeHtml(t('app.save'))}</button></div>`;
      document.getElementById('verify-2fa').addEventListener('click', async () => {
        const v = await window.qr2fa.verify(document.getElementById('totp-token').value);
        toast(v.error ? `Failed: ${v.error}` : '2FA enabled', v.error ? 'error' : 'ok');
      });
    });
  });

  register('audit', async (root) => {
    const rows = await api('/admin/audit-log?limit=500');
    root.innerHTML = `<h1>${escapeHtml(t('admin.audit'))}</h1>
      <table class="data"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Resource</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.ts)}</td><td>${escapeHtml(r.user || '')}</td><td>${escapeHtml(r.action)}</td><td>${escapeHtml(r.resource)} ${escapeHtml(r.resourceId || '')}</td></tr>`).join('')}</tbody></table>`;
  });

  register('trash', async (root) => {
    const rows = await api('/trash');
    root.innerHTML = `<h1>${escapeHtml(t('nav.trash'))}</h1>
      <table class="data"><thead><tr><th>Kind</th><th>Deleted</th><th>By</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.kind)}</td><td>${escapeHtml(r.deletedAt)}</td><td>${escapeHtml(r.by || '')}</td></tr>`).join('')}</tbody></table>`;
  });

  register('search', async (root, params) => {
    const q = decodeURIComponent(params[0] || '');
    if (!q) { root.innerHTML = `<h1>${escapeHtml(t('app.search'))}</h1>`; return; }
    const rows = await api(`/ai/search?q=${encodeURIComponent(q)}`);
    root.innerHTML = `<h1>${escapeHtml(t('app.search'))}: ${escapeHtml(q)}</h1>
      ${rows.map((r) => `<div class="card"><strong>${escapeHtml(r.title || '')}</strong> <span class="muted">${escapeHtml(r.collection)}</span><p>${escapeHtml(r.snippet || '')}</p></div>`).join('') || '<p class="muted">No matches.</p>'}`;
  });

  // -------------------------------------------------------------------------
  // Boot
  // -------------------------------------------------------------------------
  (async function boot() {
    try {
      state.user = await api('/whoami');
    } catch {
      location.replace('/ui/login.html');
      return;
    }
    await loadLang(state.lang);
    renderChrome();
    applyI18n();
    if (!location.hash) location.hash = '#/dashboard';
    navigate();
  })();
})();
