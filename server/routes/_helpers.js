'use strict';

const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { dataPath } = require('../storage');

const uploadDir = dataPath('uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^\w.\-]/g, '_');
      cb(null, `${Date.now()}-${safe}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024 }
});

function audit(req, action, resource, resourceId, detail) {
  const rbac = require('../rbacStore');
  return rbac.logAudit({
    user: req.user ? req.user.email : null,
    action, resource, resourceId, detail
  });
}

function ownerOrAuditor(getOwner) {
  return async (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'unauthorized' });
    const auth = require('../auth');
    if (auth.maxRank(req.user) >= 3) return next();
    const owner = await getOwner(req);
    if (owner && owner === req.user.email) return next();
    res.status(403).json({ error: 'forbidden' });
  };
}

module.exports = { upload, audit, ownerOrAuditor, uploadDir };
