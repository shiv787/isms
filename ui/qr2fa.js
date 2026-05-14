(function () {
  'use strict';

  // Mounted into the 2FA setup view inside the SPA (see app.js renderTwoFA()).
  window.qr2fa = {
    async begin() {
      const r = await fetch('/2fa/setup', { credentials: 'same-origin' });
      if (!r.ok) throw new Error('failed to start 2fa setup');
      return r.json();
    },
    async verify(token) {
      const r = await fetch('/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ token })
      });
      return r.json();
    },
    async disable() {
      const r = await fetch('/2fa', { method: 'DELETE', credentials: 'same-origin' });
      return r.json();
    }
  };
})();
