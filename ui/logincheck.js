(function () {
  'use strict';

  function readCookie(name) {
    return document.cookie.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='));
  }

  // If we already have a session cookie and we're on the login page, hop to the app.
  if (location.pathname.endsWith('/login.html') && readCookie('isms_session')) {
    fetch('/whoami', { credentials: 'same-origin' }).then((r) => {
      if (r.ok) location.replace('/ui/');
    });
  }
})();
