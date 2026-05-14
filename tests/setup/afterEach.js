'use strict';

afterEach(() => {
  try {
    require('../../server/db/jsonStore').clearCache();
  } catch {}
});
