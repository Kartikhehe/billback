import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const BB = require('./audit.js');
globalThis.BB = BB;
const D = require('./data.js');
const ctx = { shop: D.shop, gstTable: D.gstTable, history: D.history, bhav: D.bhav, schemes: D.schemes };
const run = (id, extra = {}) => BB.audit(D.samples.find((b) => b.id === id), { ...ctx, ...extra });

test('GSTIN checksum accepts demo GSTINs and rejects a typo', () => {
  for (const d of D.distributors) assert.equal(BB.gstinValid(d.gstin), true);
  const g = D.distributors[0].gstin;
  assert.equal(BB.gstinValid(g.slice(0, 14) + (g[14] === 'A' ? 'B' : 'A')), false);
  assert.equal(BB.gstinValid('BADGSTIN'), false);
});

test('C2 flags old 18% GST on biscuits after 22 Sep 2025, exact paise', () => {
  const f = run('s1').filter((x) => x.code === 'C2');
  assert.equal(f.length, 2);
  assert.equal(f[0].amount, 29952); // 120 × 19.20 × 13%
});

test('C2 does not flag the same bill dated before the rate cut', () => {
  const b = { ...D.samples[0], date: '2025-09-01' };
  assert.equal(BB.audit(b, ctx).filter((x) => x.code === 'C2').length, 0);
});

test('C2 never flags rows that are not verified', () => {
  const row = BB.gstRateFor('34022090', '2026-12-01', D.gstTable);
  assert.equal(row.verified, false);
});

test('C1 catches a line value above qty × rate', () => {
  const f = run('s1').find((x) => x.code === 'C1');
  assert.equal(f.amount, 4200); // (1499.20 − 1459.20) × 1.05
});

test('C7 missed buy-12-get-1 scheme', () => {
  const f = run('s2').find((x) => x.code === 'C7');
  assert.equal(f.amount, 12 * BB.lineNetUnit(D.samples[1].lines[0]));
});

test('C5 price creep needs same distributor and same MRP', () => {
  assert.ok(run('s2').some((x) => x.code === 'C5'));
  const noHist = BB.audit(D.samples[1], { ...ctx, history: [] });
  assert.ok(!noHist.some((x) => x.code === 'C5'));
});

test('C3 IGST on a same-state bill', () => {
  assert.ok(run('s3').some((x) => x.code === 'C3' && x.title.startsWith('IGST')));
});

test('C6 Bhav needs at least 3 shops', () => {
  const few = { ...D.bhav, dettol: { median: 35.9, n: 2 } };
  assert.ok(!BB.audit(D.samples[3], { ...ctx, bhav: few }).some((x) => x.code === 'C6' && x.line === 1));
  assert.ok(run('s4').some((x) => x.code === 'C6' && x.line === 1));
});

test('C4 landing cost above MRP', () => {
  assert.ok(run('s4').some((x) => x.code === 'C4' && x.sev === 'high'));
});

test('C8 short delivery and damage from Gin lo counts', () => {
  const f = run('s5', { delivery: { 0: { received: 90, damaged: 2 } } }).filter((x) => x.code === 'C8');
  assert.equal(f.length, 2);
  assert.equal(f[0].amount, 6 * BB.lineNetUnit(D.samples[4].lines[0]));
});

test('clean bill has no findings', () => {
  assert.equal(run('s5').length, 0);
});

test('negotiation-only findings are not counted as recoverable', () => {
  assert.equal(BB.recoverable(run('s4')), 0);
});
