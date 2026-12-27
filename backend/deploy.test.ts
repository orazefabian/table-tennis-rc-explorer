import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';

// Vercel deploys every file in api/ as a serverless function of its own, and
// the Hobby plan stops a deployment with more than 12. Only the deployment
// itself would notice, so this checks it in CI: helpers belong in backend/.
test('api/ holds nothing but the one endpoint', () => {
  assert.deepEqual(readdirSync(new URL('../api', import.meta.url)), ['index.ts']);
});
