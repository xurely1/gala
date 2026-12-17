'use strict';

const assert = require('node:assert/strict');
const mongoModulePath = require.resolve('../lib/mongo');
let lastQuery = null;
let lastLimit = null;
const sampleArticles = Array.from({ length: 124 }, (_, index) => ({ slug: `article-${index + 1}`, status: 'published' }));

require.cache[mongoModulePath] = {
  id: mongoModulePath,
  filename: mongoModulePath,
  loaded: true,
  exports: {
    getDb: async () => ({
      collection: (name) => {
        assert.equal(name, 'articles');
        return {
          find: (filter, options) => {
            lastQuery = { filter, options };
            return {
              sort() { return this; },
              limit(value) { lastLimit = value; return this; },
              async toArray() { return sampleArticles.slice(0, lastLimit); }
            };
          }
        };
      }
    })
  }
};

const handler = require('../api/articles');

async function invoke(query = {}) {
  let statusCode = null;
  let payload = null;
  const headers = {};
  const req = { method: 'GET', query };
  const res = {
    setHeader(name, value) { headers[name] = value; return this; },
    status(code) { statusCode = code; return this; },
    json(body) { payload = body; return this; }
  };
  await handler(req, res);
  return { statusCode, payload, headers };
}

(async () => {
  let result = await invoke({ limit: '200' });
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.articles.length, 124);
  assert.equal(lastLimit, 200);
  assert.deepEqual(lastQuery.filter, { status: 'published' });

  result = await invoke({ limit: 'not-a-number' });
  assert.equal(result.statusCode, 200);
  assert.equal(lastLimit, 124, 'invalid limits should safely fall back to 124');

  result = await invoke({ limit: '9999' });
  assert.equal(result.statusCode, 200);
  assert.equal(lastLimit, 200, 'requests must be capped at 200');

  result = await invoke({ category: 'Weddings', limit: '12' });
  assert.equal(result.statusCode, 200);
  assert.equal(lastLimit, 12);
  assert.deepEqual(lastQuery.filter, { status: 'published', category: 'Weddings' });

  console.log('✓ Articles API mock tests passed (full catalogue, invalid limit, cap and category filter).');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
