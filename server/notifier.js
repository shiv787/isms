'use strict';

const db = require('./db/database');
const mailer = require('./mailer');

let timer = null;

async function tick() {
  const today = new Date();
  const horizon = new Date(today.getTime() + 14 * 24 * 3600 * 1000);

  // Contracts/NDAs expiring in 14 days
  const legal = await db.collection('contracts').list();
  for (const c of legal) {
    if (!c.expiresAt || c.notified14d) continue;
    const exp = new Date(c.expiresAt);
    if (exp <= horizon && exp >= today && c.owner) {
      await mailer.send({
        to: c.owner,
        subject: `[ISMS] Contract ${c.title} expires ${c.expiresAt}`,
        text: `Contract "${c.title}" expires on ${c.expiresAt}. Please review.`
      });
      await db.collection('contracts').update(c.id, { notified14d: true });
    }
  }

  // GDPR deletion-log items due today
  const deletions = await db.collection('deletionLog').list();
  for (const d of deletions) {
    if (!d.dueAt || d.notifiedDue) continue;
    if (new Date(d.dueAt) <= today && d.owner) {
      await mailer.send({
        to: d.owner,
        subject: `[ISMS] Deletion due: ${d.subject}`,
        text: `Deletion of "${d.subject}" is due (${d.dueAt}).`
      });
      await db.collection('deletionLog').update(d.id, { notifiedDue: true });
    }
  }
}

async function start() {
  if (timer) return;
  // Hourly tick. In tests we skip the timer entirely.
  if (process.env.NODE_ENV === 'test') return;
  await tick().catch((e) => console.error('[notifier] tick failed', e));
  timer = setInterval(() => {
    tick().catch((e) => console.error('[notifier] tick failed', e));
  }, 60 * 60 * 1000);
  if (timer.unref) timer.unref();
}

function stop() { if (timer) { clearInterval(timer); timer = null; } }

module.exports = { start, stop, tick };
