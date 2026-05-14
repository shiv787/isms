(function () {
  'use strict';

  const form = document.getElementById('login-form');
  const errEl = document.getElementById('login-error');
  const totpRow = document.getElementById('totp-row');
  const langSel = document.getElementById('lang');

  async function loadLang(lang) {
    try {
      const r = await fetch(`/ui/i18n/${lang}.json`);
      if (!r.ok) return;
      const dict = await r.json();
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const k = el.getAttribute('data-i18n');
        if (dict[k]) el.textContent = dict[k];
      });
      localStorage.setItem('isms_lang', lang);
    } catch {}
  }

  const initLang = localStorage.getItem('isms_lang') || (navigator.language || 'en').slice(0, 2);
  langSel.value = ['en', 'de', 'fr', 'nl'].includes(initLang) ? initLang : 'en';
  loadLang(langSel.value);
  langSel.addEventListener('change', () => loadLang(langSel.value));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.textContent = '';
    const fd = new FormData(form);
    const body = {
      email: fd.get('email'),
      password: fd.get('password'),
      totp: fd.get('totp') || undefined
    };
    try {
      const r = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body)
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        location.replace('/ui/');
        return;
      }
      if (r.ok && data.totpRequired) {
        totpRow.hidden = false;
        errEl.textContent = '2FA code required';
        return;
      }
      errEl.textContent = data.error === 'invalid_credentials' ? 'Invalid email or password.'
        : data.error === 'invalid_totp' ? 'Invalid 2FA code.' : 'Sign-in failed.';
    } catch (err) {
      errEl.textContent = 'Network error: ' + err.message;
    }
  });
})();
