import {
  BREAK_SLOTS,
  COUPON_DEFINITIONS,
  FLOORS,
  MENU_ITEMS,
  NOTE_DENOMS,
} from '../data/canteenConfig';
import {
  BreakRecord,
  BreakSlot,
  CouponBatchSale,
  CouponCountMap,
  CouponValidationResult,
  FloorId,
  MenuItem,
  NotesMap,
  ReconciliationStatus,
  RedeemedCouponLog,
  StockMap,
  UpiTransaction,
  WastageEntry,
} from '../types/canteen';

export function computeSoldStock(
  opening: StockMap,
  transfersIn: StockMap,
  transfersOut: StockMap,
  closing: StockMap,
  wastage: WastageEntry[],
  items: MenuItem[] = MENU_ITEMS
): StockMap {
  const sold: StockMap = {};
  for (const item of items) {
    const open = Math.max(0, opening[item.id] ?? 0);
    const tIn = Math.max(0, transfersIn[item.id] ?? 0);
    const tOut = Math.max(0, transfersOut[item.id] ?? 0);
    const close = Math.max(0, closing[item.id] ?? 0);
    const wasted = wastage
      .filter((w) => w.itemId === item.id)
      .reduce((sum, w) => sum + Math.max(0, w.qty), 0);

    const available = Math.max(0, open + tIn - tOut);
    sold[item.id] = Math.max(0, available - close - wasted);
  }
  return sold;
}

export function computeCashFromNotes(notes: NotesMap, coinsRs: number): number {
  const notesSum = NOTE_DENOMS.reduce(
    (sum, denom) => sum + Math.max(0, notes[denom] ?? 0) * denom,
    0
  );
  return notesSum + Math.max(0, coinsRs || 0);
}

export function computeCouponsValue(coupons: CouponCountMap): number {
  return COUPON_DEFINITIONS.reduce(
    (sum, def) => sum + Math.max(0, coupons[def.id] ?? 0) * def.valueRs,
    0
  );
}

export function getReconciliationStatus(varianceRs: number): ReconciliationStatus {
  if (varianceRs < -30) return 'SHORTFALL';
  if (varianceRs < 0) return 'CHECK';
  return 'OK';
}

export function computeBreakFinancials(params: {
  openingStock: StockMap;
  transfersIn: StockMap;
  transfersOut: StockMap;
  closingStock: StockMap;
  wastage: WastageEntry[];
  notesBreakdown: NotesMap;
  coinsRs: number;
  floorUpiRs: number;
  couponsRedeemed: CouponCountMap;
  items?: MenuItem[];
}) {
  const items = params.items ?? MENU_ITEMS;
  const soldStock = computeSoldStock(
    params.openingStock,
    params.transfersIn,
    params.transfersOut,
    params.closingStock,
    params.wastage,
    items
  );

  const expectedRs = items.reduce(
    (sum, item) => sum + (soldStock[item.id] ?? 0) * item.price,
    0
  );

  const wastageValueRs = params.wastage.reduce((sum, w) => {
    const item = items.find((i) => i.id === w.itemId);
    return sum + Math.max(0, w.qty) * (item?.price ?? 0);
  }, 0);

  const cashTotalRs = computeCashFromNotes(params.notesBreakdown, params.coinsRs);
  const couponsTotalRs = computeCouponsValue(params.couponsRedeemed);
  const upiRs = Math.max(0, params.floorUpiRs || 0);
  const actualTotalRs = cashTotalRs + upiRs + couponsTotalRs;
  const varianceRs = actualTotalRs - expectedRs;
  const status = getReconciliationStatus(varianceRs);

  return {
    soldStock,
    expectedRs,
    wastageValueRs,
    cashTotalRs,
    couponsTotalRs,
    actualTotalRs,
    varianceRs,
    status,
  };
}

export function formatBreakCountdown(
  slots: BreakSlot[],
  now: Date = new Date(),
  hi = false
): { isLive: boolean; label: string; countdown: string } {
  if (!slots.length) {
    return { isLive: false, label: '', countdown: '--:--:--' };
  }
  const nowSec =
    now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const sorted = [...slots].sort((a, b) => a.startMinutes - b.startMinutes);

  const fmt = (sec: number) => {
    const s = Math.max(0, sec);
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  };

  for (const slot of sorted) {
    const startSec = slot.startMinutes * 60;
    const endSec = slot.endMinutes * 60;
    if (nowSec >= startSec && nowSec <= endSec) {
      return {
        isLive: true,
        label: hi ? `ब्रेक चालू: ${slot.labelHi}` : `LIVE: ${slot.labelEn}`,
        countdown: fmt(endSec - nowSec),
      };
    }
    if (nowSec < startSec) {
      return {
        isLive: false,
        label: hi ? `अगला ब्रेक: ${slot.labelHi}` : `Next: ${slot.labelEn}`,
        countdown: fmt(startSec - nowSec),
      };
    }
  }

  // After last break today -> countdown to first break tomorrow
  const first = sorted[0];
  const remainingSec = 24 * 3600 - nowSec + first.startMinutes * 60;
  return {
    isLive: false,
    label: hi ? `कल पहला ब्रेक: ${first.labelHi}` : `Tomorrow: ${first.labelEn}`,
    countdown: fmt(remainingSec),
  };
}

export function detectActiveBreakSlot(
  now: Date = new Date(),
  slots: BreakSlot[] = BREAK_SLOTS
): BreakSlot {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const sorted = [...slots].sort((a, b) => a.startMinutes - b.startMinutes);
  if (sorted.length === 0) return BREAK_SLOTS[0];
  if (currentMinutes < sorted[0].startMinutes) return sorted[0];

  // Stay on the previous break until the next break actually starts
  let active = sorted[0];
  for (const slot of sorted) {
    if (currentMinutes >= slot.startMinutes) {
      active = slot;
    } else {
      break;
    }
  }
  return active;
}

export function getFloorNameHi(floorId: FloorId): string {
  return FLOORS.find((f) => f.id === floorId)?.nameHi ?? floorId;
}

export function getFloorNameEn(floorId: FloorId): string {
  return FLOORS.find((f) => f.id === floorId)?.nameEn ?? floorId;
}

export function buildHindiVoiceSummary(params: {
  floorId: FloorId;
  expectedRs: number;
  cashTotalRs: number;
  floorUpiRs: number;
  couponsTotalRs: number;
  actualTotalRs: number;
  varianceRs: number;
}): string {
  const floorName = getFloorNameHi(params.floorId).replace(/\s*\(.*?\)/g, '');
  const diffText =
    params.varianceRs < -30
      ? `सावधान! ${Math.abs(params.varianceRs)} रुपये कम हैं।`
      : params.varianceRs < 0
      ? `${Math.abs(params.varianceRs)} रुपये का अंतर है।`
      : `हिसाब बिल्कुल सही है।`;

  return `${floorName}। कुल बिक्री ${params.expectedRs} रुपये। नकद ${params.cashTotalRs} रुपये। यूपीआई ${params.floorUpiRs} रुपये। कूपन ${params.couponsTotalRs} रुपये। कुल जमा ${params.actualTotalRs} रुपये। ${diffText}`;
}

export interface DemandRecommendation {
  floorId: FloorId;
  breakId: string;
  avgSamosaSold: number;
  recommendedSamosaOpen: number;
  avgChipsSold: number;
  recommendedChipsOpen: number;
}

export function computeDemandRecommendations(
  records: BreakRecord[]
): DemandRecommendation[] {
  const map = new Map<string, BreakRecord[]>();
  for (const r of records) {
    const key = `${r.floorId}__${r.breakId}`;
    const arr = map.get(key) ?? [];
    arr.push(r);
    map.set(key, arr);
  }

  const out: DemandRecommendation[] = [];
  for (const [key, list] of map.entries()) {
    const [floorId, breakId] = key.split('__') as [FloorId, string];
    const avgSamosa =
      list.reduce((s, r) => s + (r.soldStock.samosa ?? 0), 0) / list.length;
    const avgChips =
      list.reduce((s, r) => s + (r.soldStock.chips ?? 0), 0) / list.length;

    out.push({
      floorId,
      breakId,
      avgSamosaSold: Math.round(avgSamosa),
      // Add 10% safety buffer rounded to nearest 5
      recommendedSamosaOpen: Math.max(10, Math.ceil((avgSamosa * 1.1) / 5) * 5),
      avgChipsSold: Math.round(avgChips),
      recommendedChipsOpen: Math.max(10, Math.ceil((avgChips * 1.1) / 5) * 5),
    });
  }
  return out;
}

export function generateReconciliationCsv(records: BreakRecord[]): string {
  const headers = [
    'Date',
    'Shift',
    'Break_Id',
    'Break_Label',
    'Floor',
    'Staff',
    'Samosa_Open',
    'Samosa_Close',
    'Samosa_Sold',
    'Chips_Sold',
    'Tea_Sold',
    'Biscuit_Sold',
    'Expected_Total_Rs',
    'Cash_Collected_Rs',
    'Floor_UPI_Rs',
    'Coupons_Redeemed_Rs',
    'Actual_Total_Rs',
    'Variance_Rs',
    'Wastage_Rs',
    'Status',
    'Sync_Status',
  ];

  const rows = records.map((r) => [
    r.date,
    r.shift,
    r.breakId,
    r.breakLabel,
    getFloorNameEn(r.floorId),
    r.staffName,
    r.openingStock.samosa ?? 0,
    r.closingStock.samosa ?? 0,
    r.soldStock.samosa ?? 0,
    r.soldStock.chips ?? 0,
    r.soldStock.tea ?? 0,
    r.soldStock.biscuit ?? 0,
    r.expectedRs,
    r.cashTotalRs,
    r.floorUpiRs,
    r.couponsTotalRs,
    r.actualTotalRs,
    r.varianceRs,
    r.wastageValueRs,
    r.status,
    r.syncStatus,
  ]);

  return [
    headers.join(','),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');
}

export function validateCouponSerial(params: {
  serial: number;
  batches: CouponBatchSale[];
  redeemedLogs: RedeemedCouponLog[];
  activeCycle: string;
}): CouponValidationResult {
  const { serial, batches, redeemedLogs, activeCycle } = params;
  if (!Number.isFinite(serial) || serial <= 0) {
    return { valid: false, reason: 'NOT_FOUND', message: 'Invalid serial number' };
  }

  const prev = redeemedLogs.find((l) => l.serial === serial);
  if (prev) {
    return {
      valid: false,
      reason: 'ALREADY_REDEEMED',
      message: `REUSE FRAUD! #${serial} already redeemed at ${prev.redeemedAt} on ${prev.floorId}`,
      previousRedemption: prev,
    };
  }

  const batch = batches.find(
    (b) =>
      b.serialStart !== undefined &&
      b.serialEnd !== undefined &&
      serial >= b.serialStart &&
      serial <= b.serialEnd
  );

  if (!batch) {
    return {
      valid: false,
      reason: 'NOT_FOUND',
      message: `Serial #${serial} not found in any issued/printed batch`,
    };
  }

  if (batch.stage === 'destroyed') {
    return {
      valid: false,
      reason: 'DESTROYED',
      message: `Batch for #${serial} is marked DESTROYED`,
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  if (batch.validTo && today > batch.validTo) {
    return {
      valid: false,
      reason: 'EXPIRED_CYCLE',
      message: `EXPIRED! #${serial} expired on ${batch.validTo}${
        batch.studentName ? ` (${batch.studentName})` : ''
      }`,
    };
  }
  if (batch.validFrom && today < batch.validFrom) {
    return {
      valid: false,
      reason: 'EXPIRED_CYCLE',
      message: `NOT YET VALID! #${serial} valid from ${batch.validFrom}`,
    };
  }

  if (
    activeCycle &&
    batch.cycleLabel &&
    batch.cycleLabel !== 'All Cycles' &&
    batch.cycleLabel.toLowerCase() !== activeCycle.toLowerCase()
  ) {
    return {
      valid: false,
      reason: 'EXPIRED_CYCLE',
      message: `EXPIRED! #${serial} belongs to "${batch.cycleLabel}" (Active: "${activeCycle}")`,
    };
  }

  const def = COUPON_DEFINITIONS.find((c) => c.id === batch.couponType);
  return {
    valid: true,
    reason: 'OK',
    message: `VALID #${serial} — ${def?.nameEn ?? 'Coupon'}${
      def ? ` (₹${def.valueRs})` : ''
    }`,
    couponType: batch.couponType ?? 'samosa_yellow_12',
    valueRs: def?.valueRs ?? 0,
  };
}

export function parseReconciliationCsv(csvText: string): BreakRecord[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const records: BreakRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(',')
      .map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 10) continue;

    const date = cols[0] || new Date().toISOString().slice(0, 10);
    const shiftRaw = (cols[1] || 'Morning').toLowerCase();
    const shift = shiftRaw.includes('even') ? 'evening' : 'morning';
    const breakLabel = cols[2] || 'Break 1';
    const floorRaw = (cols[4] || cols[3] || 'basement').toLowerCase();
    const floorId: FloorId = floorRaw.includes('1')
      ? 'floor1'
      : floorRaw.includes('2')
      ? 'floor2'
      : floorRaw.includes('3')
      ? 'floor3'
      : floorRaw.includes('4')
      ? 'floor4'
      : 'basement';
    const staffName = cols[5] || 'Staff';
    const expectedRs = Number(cols[14] ?? cols[8] ?? 0) || 0;
    const cashTotalRs = Number(cols[15] ?? cols[9] ?? 0) || 0;
    const floorUpiRs = Number(cols[16] ?? cols[10] ?? 0) || 0;
    const couponsTotalRs = Number(cols[17] ?? cols[11] ?? 0) || 0;
    const actualTotalRs =
      Number(cols[18] ?? cashTotalRs + floorUpiRs + couponsTotalRs) || 0;
    const varianceRs = actualTotalRs - expectedRs;

    records.push({
      id: `csv_${date}_${i}_${floorId}`,
      date,
      shift,
      breakId: `CSV_${i}`,
      breakLabel,
      floorId,
      staffId: 'csv_import',
      staffName,
      openingStock: { samosa: Number(cols[6] ?? 0) || 0 },
      transfersIn: {},
      transfersOut: {},
      closingStock: { samosa: Number(cols[7] ?? 0) || 0 },
      wastage: [],
      soldStock: { samosa: Number(cols[8] ?? 0) || 0 },
      notesBreakdown: { 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0 },
      coinsRs: 0,
      floorUpiRs,
      couponsRedeemed: {
        samosa_yellow_12: 0,
        snack_blue_10: 0,
        combo_green_20: 0,
        samosa_pink_12: 0,
      },
      expectedRs,
      cashTotalRs,
      couponsTotalRs,
      actualTotalRs,
      varianceRs,
      wastageValueRs: 0,
      status: getReconciliationStatus(varianceRs),
      openingLocked: true,
      syncStatus: 'pending',
    });
  }
  return records;
}

export function matchTimeToBreakId(
  timeStr: string,
  slots: BreakSlot[] = BREAK_SLOTS
): string {
  const m = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 'OFF_PEAK';
  let hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (timeStr.toLowerCase().includes('pm') && hh < 12) hh += 12;
  if (timeStr.toLowerCase().includes('am') && hh === 12) hh = 0;
  const mins = hh * 60 + mm;

  for (const slot of slots) {
    if (mins >= slot.startMinutes - 5 && mins <= slot.endMinutes + 15) {
      return slot.id;
    }
  }
  return 'OFF_PEAK';
}

export function resolveFloorFromMerchant(
  merchantHint: string,
  fallback: FloorId
): FloorId {
  const s = merchantHint.toLowerCase();
  if (s.includes('base') || s.includes('lg')) return 'basement';
  if (s.includes('floor1') || s.includes('1st') || s.includes('f1')) return 'floor1';
  if (s.includes('floor2') || s.includes('2nd') || s.includes('f2')) return 'floor2';
  if (s.includes('floor3') || s.includes('3rd') || s.includes('f3')) return 'floor3';
  if (s.includes('floor4') || s.includes('4th') || s.includes('f4')) return 'floor4';
  return fallback;
}

export function parseUpiStatementCsv(
  csvText: string,
  fallbackFloor: FloorId = 'floor3',
  slots: BreakSlot[] = BREAK_SLOTS
): UpiTransaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0]
    .split(',')
    .map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());

  const findCol = (keys: string[]) =>
    headers.findIndex((h) => keys.some((k) => h.includes(k)));

  const dateIdx = findCol(['date', 'txn_date']);
  const timeIdx = findCol(['time', 'timestamp']);
  const amtIdx = findCol(['amount', 'amt', 'credit']);
  const statusIdx = findCol(['status', 'state']);
  const merchIdx = findCol(['merchant', 'store', 'terminal', 'floor', 'vpa']);
  const utrIdx = findCol(['utr', 'txn_id', 'ref']);
  const provIdx = findCol(['provider', 'app', 'source']);

  const out: UpiTransaction[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(',')
      .map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 2) continue;

    if (statusIdx >= 0) {
      const st = (cols[statusIdx] ?? '').toUpperCase();
      if (st && !['SUCCESS', 'COMPLETED', 'PAID', 'OK'].includes(st)) continue;
    }

    const rawAmt = amtIdx >= 0 ? cols[amtIdx] : cols[2];
    const amountRs = parseFloat((rawAmt ?? '').replace(/[^\d.]/g, '')) || 0;
    if (amountRs <= 0) continue;

    const rawDate =
      (dateIdx >= 0 ? cols[dateIdx] : cols[0]) ||
      new Date().toISOString().slice(0, 10);
    const date = rawDate.slice(0, 10);

    let time = timeIdx >= 0 ? cols[timeIdx] : cols[1] || '';
    if (!time && rawDate.includes(' ')) {
      time = rawDate.split(' ').slice(1).join(' ');
    }
    const timeMatch = time.match(/(\d{1,2}:\d{2}(?:\s?[ap]m)?)/i);
    const cleanTime = timeMatch ? timeMatch[1] : '00:00';

    const merch = (merchIdx >= 0 ? cols[merchIdx] : cols[3]) ?? '';
    const floorId = resolveFloorFromMerchant(merch, fallbackFloor);
    const breakId = matchTimeToBreakId(cleanTime, slots);
    const utr = utrIdx >= 0 ? cols[utrIdx] : undefined;
    const provRaw = (provIdx >= 0 ? cols[provIdx] : '').toLowerCase();
    const provider: UpiTransaction['provider'] = provRaw.includes('paytm')
      ? 'paytm'
      : provRaw.includes('phonepe')
      ? 'phonepe'
      : 'upi';

    out.push({
      id: utr ? `upi_${utr}` : `upi_${date}_${i}_${Math.round(amountRs * 100)}`,
      date,
      time: cleanTime,
      amountRs,
      provider,
      merchantSubId: merch || floorId.toUpperCase(),
      floorId,
      breakId,
      utr,
    });
  }
  return out;
}

export interface UpiBucketRow {
  floorId: FloorId;
  breakId: string;
  count: number;
  totalRs: number;
}

export function summarizeUpiByFloorAndBreak(
  txs: UpiTransaction[]
): UpiBucketRow[] {
  const map = new Map<string, UpiBucketRow>();
  for (const tx of txs) {
    const key = `${tx.floorId}__${tx.breakId}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalRs += tx.amountRs;
    } else {
      map.set(key, {
        floorId: tx.floorId,
        breakId: tx.breakId,
        count: 1,
        totalRs: tx.amountRs,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalRs - a.totalRs);
}

