'use strict';

const QRCode = require('qrcode');
const totp = require('./totp');
const rbacStore = require('./rbacStore');

async function beginSetup(user) {
  const secret = totp.generateSecret();
  const uri = totp.otpAuthUri({ secret, label: user.email });
  const qrDataUrl = await QRCode.toDataURL(uri);
  // Stash the proposed secret on the user pending verification
  await rbacStore.updateUser(user.id, { totpSecretPending: secret });
  return { secret, uri, qrDataUrl };
}

async function confirmSetup(user, token) {
  if (!user.totpSecretPending) return { error: 'no_setup_in_progress' };
  if (!totp.verify(user.totpSecretPending, token)) return { error: 'invalid_totp' };
  await rbacStore.updateUser(user.id, {
    totpSecret: user.totpSecretPending, totpSecretPending: null
  });
  return { ok: true };
}

async function disable(user) {
  await rbacStore.updateUser(user.id, { totpSecret: null, totpSecretPending: null });
  return { ok: true };
}

module.exports = { beginSetup, confirmSetup, disable };
