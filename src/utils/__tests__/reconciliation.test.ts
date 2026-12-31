// @ts-nocheck
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  emptyCoupons,
  emptyNotes,
} from '../../data/canteenConfig';
import {
  buildHindiVoiceSummary,
  computeBreakFinancials,
  computeDemandRecommendations,
  computeSoldStock,
  detectActiveBreakSlot,
  generateReconciliationCsv,
  getReconciliationStatus,
  parseUpiStatementCsv,
  summarizeUpiByFloorAndBreak,
} from '../reconciliation';

const SAMPLE_RECORDS = [
  {
    id: '2026-12-04_M_B1_floor3',
    date: '2026-12-04',
    shift: 'morning',
    breakId: 'M_B1',
    breakLabel: 'Morning Break 1',
    floorId: 'floor3',
    staffId: 'staff_d',
    staffName: 'Vikas',
    openingStock: { samosa: 160 },
    transfersIn: {},
    transfersOut: {},
    closingStock: { samosa: 60 },
    wastage: [],
    soldStock: { samosa: 100 },
    notesBreakdown: emptyNotes(),
    coinsRs: 0,
    floorUpiRs: 1020,
    couponsRedeemed: emptyCoupons(),
    expectedRs: 1650,
    cashTotalRs: 630,
    couponsTotalRs: 0,
    actualTotalRs: 1650,
    varianceRs: 0,
    wastageValueRs: 0,
    status: 'OK',
    openingLocked: true,
    syncStatus: 'synced',
  },
];

test('computeSoldStock accounts for transfersIn, transfersOut, closing, and wastage', () => {
  const sold = computeSoldStock(
    { samosa: 100, chips: 40 },
    { samosa: 50 }, // refill from basement
    { chips: 10 },  // sent out
    { samosa: 20, chips: 5 },
    [{ itemId: 'samosa', qty: 5, reasonHi: 'dropped', timestamp: '08:30' }]
  );
  // 100 + 50 - 20 - 5 = 125 samosas sold
  assert.equal(sold.samosa, 125);
  // 40 - 10 - 5 = 25 chips sold
  assert.equal(sold.chips, 25);
});

test('computeBreakFinancials detects exact match, minor check, and shortfall', () => {
  const base = computeBreakFinancials({
    openingStock: { samosa: 100 },
    transfersIn: {},
    transfersOut: {},
    closingStock: { samosa: 0 },
    wastage: [],
    notesBreakdown: { ...emptyNotes(), 500: 1, 100: 2 },
    coinsRs: 0,
    floorUpiRs: 500,
    couponsRedeemed: emptyCoupons(),
  });
  // Expected = 100 * 12 = 1200; Actual = 700 cash + 500 upi = 1200
  assert.equal(base.expectedRs, 1200);
  assert.equal(base.actualTotalRs, 1200);
  assert.equal(base.varianceRs, 0);
  assert.equal(base.status, 'OK');

  assert.equal(getReconciliationStatus(-20), 'CHECK');
  assert.equal(getReconciliationStatus(-31), 'SHORTFALL');
});

test('computeBreakFinancials includes redeemed coupons in actual total', () => {
  const coupons = { ...emptyCoupons(), samosa_yellow_12: 10, snack_blue_10: 5 };
  const fin = computeBreakFinancials({
    openingStock: { samosa: 10, chips: 5 },
    transfersIn: {},
    transfersOut: {},
    closingStock: { samosa: 0, chips: 0 },
    wastage: [],
    notesBreakdown: emptyNotes(),
    coinsRs: 0,
    floorUpiRs: 0,
    couponsRedeemed: coupons,
  });
  assert.equal(fin.expectedRs, 170);
  assert.equal(fin.couponsTotalRs, 170);
  assert.equal(fin.varianceRs, 0);
});

test('detectActiveBreakSlot picks morning and evening breaks accurately', () => {
  const morning = new Date('2026-12-04T08:15:00');
  assert.equal(detectActiveBreakSlot(morning).id, 'M_B1');

  const evening = new Date('2026-12-04T17:08:00');
  assert.equal(detectActiveBreakSlot(evening).id, 'E_B5');
});

test('buildHindiVoiceSummary formats shortfall warning in Hindi', () => {
  const txt = buildHindiVoiceSummary({
    floorId: 'floor3',
    expectedRs: 1650,
    cashTotalRs: 600,
    floorUpiRs: 900,
    couponsTotalRs: 0,
    actualTotalRs: 1500,
    varianceRs: -150,
  });
  assert.match(txt, /150 रुपये कम/);
});

test('computeDemandRecommendations & generateReconciliationCsv work on records', () => {
  const recs = computeDemandRecommendations(SAMPLE_RECORDS);
  assert.ok(recs.length >= 1);
  const floor3 = recs.find((r) => r.floorId === 'floor3');
  assert.ok(floor3 && floor3.recommendedSamosaOpen >= 110);

  const csv = generateReconciliationCsv(SAMPLE_RECORDS);
  assert.ok(csv.startsWith('Date,Shift,Break_Id'));
  assert.ok(csv.includes('Floor 3') || csv.includes('3rd Floor'));
});

test('parseUpiStatementCsv buckets Paytm/PhonePe transactions by break and floor', () => {
  const sampleCsv = [
    'Date,Time,Amount,Status,Merchant_Id,Provider',
    '2026-12-04,08:15,12,SUCCESS,CW-FLOOR3,Paytm',
    '2026-12-04,08:22,24,SUCCESS,CW-FLOOR3,PhonePe',
    '2026-12-04,08:30,10,FAILED,CW-FLOOR3,Paytm',
    '2026-12-04,17:08,12,SUCCESS,CW-FLOOR4,PhonePe',
  ].join('\n');

  const txs = parseUpiStatementCsv(sampleCsv, 'basement');
  assert.equal(txs.length, 3);
  const buckets = summarizeUpiByFloorAndBreak(txs);
  const f3b1 = buckets.find((b) => b.floorId === 'floor3' && b.breakId === 'M_B1');
  const f4b5 = buckets.find((b) => b.floorId === 'floor4' && b.breakId === 'E_B5');
  assert.equal(f3b1?.totalRs, 36);
  assert.equal(f3b1?.count, 2);
  assert.equal(f4b5?.totalRs, 12);
});
