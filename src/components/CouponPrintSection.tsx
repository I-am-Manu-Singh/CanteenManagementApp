import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COUPON_DEFINITIONS } from '../data/canteenConfig';
import { useCanteen } from '../store/canteenStore';
import { CouponTypeId } from '../types/canteen';
import { DatePickerModal } from './DateTimePickerModal';

function addDaysStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildA4CouponHtml(params: {
  couponType: CouponTypeId;
  startSerial: number;
  cycleLabel: string;
}) {
  const def =
    COUPON_DEFINITIONS.find((c) => c.id === params.couponType) ??
    COUPON_DEFINITIONS[0];

  const bgMap: Record<CouponTypeId, string> = {
    samosa_yellow_12: '#fef9c3',
    snack_blue_10: '#e0f2fe',
    combo_green_20: '#dcfce7',
    samosa_pink_12: '#fce7f3',
  };
  const bg = bgMap[params.couponType];

  const cells = Array.from({ length: 21 }, (_, idx) => {
    const serial = params.startSerial + idx;
    return `
      <div class="coupon" style="background:${bg};border-color:${def.colorHex};">
        <div class="c-top">
          <span class="c-brand">CW KOTA CANTEEN</span>
          <span class="c-serial">#${serial}</span>
        </div>
        <div class="c-mid">
          <div class="c-val">₹${def.valueRs}</div>
          <div class="c-item">${def.nameEn}</div>
        </div>
        <div class="c-bot">
          <span>${params.cycleLabel}</span>
          <span class="stamp-box">STAMP</span>
        </div>
      </div>
    `;
  }).join('');

  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    body { margin: 0; padding: 8mm; }
    .banner { border: 2px dashed #334155; border-radius: 6px; padding: 6px 10px; margin-bottom: 5mm; display: flex; justify-content: space-between; font-size: 11px; font-weight: 800; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
    .coupon { border: 1.8px dashed #475569; border-radius: 8px; padding: 8px; min-height: 34mm; display: flex; flex-direction: column; justify-content: space-between; }
    .c-top { display: flex; justify-content: space-between; font-size: 9px; font-weight: 800; border-bottom: 1px solid rgba(0,0,0,0.12); padding-bottom: 3px; }
    .c-serial { font-family: monospace; background: rgba(0,0,0,0.08); padding: 1px 4px; border-radius: 3px; }
    .c-mid { text-align: center; padding: 4px 0; }
    .c-val { font-size: 20px; font-weight: 900; }
    .c-item { font-size: 10px; font-weight: 700; }
    .c-bot { display: flex; justify-content: space-between; align-items: flex-end; font-size: 8px; border-top: 1px dotted rgba(0,0,0,0.2); padding-top: 3px; }
    .stamp-box { border: 1px solid #334155; padding: 1px 5px; border-radius: 3px; font-weight: 800; background: rgba(255,255,255,0.7); }
  </style></head>
  <body>
    <div class="banner">
      <span>THE CAFE FOOD • CAREERWILL KOTA CANTEEN</span>
      <span>Serials #${params.startSerial} – #${params.startSerial + 20} • ${params.cycleLabel}</span>
    </div>
    <div class="grid">${cells}</div>
  </body></html>`;
}

export const CouponPrintSection: React.FC = () => {
  const {
    colors,
    activeCouponCycle,
    activeBuildingId,
    couponBatches,
    addCouponBatch,
    updateCouponBatchStage,
  } = useCanteen();

  const [couponType, setCouponType] =
    useState<CouponTypeId>('samosa_yellow_12');
  const [startSerial, setStartSerial] = useState('1001');
  const [cycleLabel, setCycleLabel] = useState(activeCouponCycle);

  // Student Distribution Form
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [sellSerialStart, setSellSerialStart] = useState('1001');
  const [sellCount, setSellCount] = useState('9');
  const [sellCash, setSellCash] = useState('100');
  const [validFrom, setValidFrom] = useState(() => addDaysStr(0));
  const [validTo, setValidTo] = useState(() => addDaysStr(7));
  const [dateTarget, setDateTarget] = useState<'from' | 'to' | null>(null);

  // Search, Filter, Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'expiring' | 'expired'
  >('all');
  const [sortBy, setSortBy] = useState<'newest' | 'expiring'>('newest');

  const today = new Date().toISOString().slice(0, 10);
  const soonDate = addDaysStr(2);

  const filteredBatches = useMemo(() => {
    let list = couponBatches.filter((b) => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hitName = (b.studentName ?? '').toLowerCase().includes(q);
        const hitPhone = (b.studentPhone ?? '').toLowerCase().includes(q);
        const hitBundle = b.bundleName.toLowerCase().includes(q);
        const qNum = parseInt(q, 10);
        const hitSerial =
          !isNaN(qNum) &&
          b.serialStart !== undefined &&
          b.serialEnd !== undefined &&
          qNum >= b.serialStart &&
          qNum <= b.serialEnd;
        if (!hitName && !hitPhone && !hitBundle && !hitSerial) return false;
      }
      if (statusFilter === 'expired') {
        return !!b.validTo && today > b.validTo;
      }
      if (statusFilter === 'expiring') {
        return !!b.validTo && b.validTo >= today && b.validTo <= soonDate;
      }
      if (statusFilter === 'active') {
        return !b.validTo || b.validTo >= today;
      }
      return true;
    });

    if (sortBy === 'expiring') {
      list = [...list].sort((a, b) =>
        (a.validTo ?? '9999-12-31').localeCompare(b.validTo ?? '9999-12-31')
      );
    }
    return list;
  }, [couponBatches, searchQuery, statusFilter, sortBy, today, soonDate]);

  const handlePrintA4 = async () => {
    const start = parseInt(startSerial || '1001', 10) || 1001;
    const html = buildA4CouponHtml({
      couponType,
      startSerial: start,
      cycleLabel,
    });
    const def =
      COUPON_DEFINITIONS.find((c) => c.id === couponType) ??
      COUPON_DEFINITIONS[0];

    try {
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri);
        } else {
          await Print.printAsync({ html });
        }
      }

      addCouponBatch({
        date: today,
        bundleName: `A4 Sheet (${def.nameEn})`,
        couponType,
        serialStart: start,
        serialEnd: start + 20,
        validFrom,
        validTo,
        buildingId: activeBuildingId,
        cashReceivedRs: 0,
        faceValueIssuedRs: 21 * def.valueRs,
        couponCount: 21,
        cycleLabel,
        stage: 'printed',
      });
      setStartSerial(String(start + 21));
    } catch {
      Alert.alert('Print Error', 'Could not generate A4 coupon PDF.');
    }
  };

  const handleSellToStudent = () => {
    const sStart = parseInt(sellSerialStart || '1001', 10) || 1001;
    const cnt = Math.max(1, parseInt(sellCount || '9', 10) || 9);
    const cash = parseInt(sellCash || '100', 10) || 100;
    const def =
      COUPON_DEFINITIONS.find((c) => c.id === couponType) ??
      COUPON_DEFINITIONS[0];

    addCouponBatch({
      date: today,
      bundleName: `${studentName.trim() || 'Student'} (${def.nameEn})`,
      couponType,
      serialStart: sStart,
      serialEnd: sStart + cnt - 1,
      studentName: studentName.trim() || 'Walk-in Student',
      studentPhone: studentPhone.trim(),
      validFrom,
      validTo,
      buildingId: activeBuildingId,
      cashReceivedRs: cash,
      faceValueIssuedRs: cnt * def.valueRs,
      couponCount: cnt,
      cycleLabel,
      stage: 'sold',
    });

    setSellSerialStart(String(sStart + cnt));
    setStudentName('');
    setStudentPhone('');
    Alert.alert('Issued', `Coupons #${sStart}–#${sStart + cnt - 1} issued.`);
  };

  return (
    <View>
      {/* Sell & Assign Coupons to Student with Validity */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="person-add" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Sell Coupons to Student (Serials &amp; Validity)
          </Text>
        </View>
        <View style={styles.rowGap}>
          <TextInput
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: colors.card2,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Student Name"
            placeholderTextColor={colors.muted}
            value={studentName}
            onChangeText={setStudentName}
          />
          <TextInput
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: colors.card2,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Mobile No."
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            value={studentPhone}
            onChangeText={setStudentPhone}
          />
        </View>

        <View style={[styles.rowGap, { marginTop: 8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.lbl, { color: colors.muted }]}>Start #</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              value={sellSerialStart}
              onChangeText={setSellSerialStart}
            />
          </View>
          <View style={{ flex: 0.8 }}>
            <Text style={[styles.lbl, { color: colors.muted }]}>Qty</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              value={sellCount}
              onChangeText={setSellCount}
            />
          </View>
          <View style={{ flex: 0.9 }}>
            <Text style={[styles.lbl, { color: colors.muted }]}>Cash ₹</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              value={sellCash}
              onChangeText={setSellCash}
            />
          </View>
        </View>

        {/* Validity Presets + Date Pickers */}
        <View style={[styles.rowGap, { marginTop: 10, flexWrap: 'wrap' }]}>
          {[
            { lbl: '1 Day', days: 1 },
            { lbl: '7 Days', days: 7 },
            { lbl: '15 Days', days: 15 },
          ].map((p) => (
            <TouchableOpacity
              key={p.lbl}
              style={[
                styles.chip,
                { backgroundColor: colors.card2, borderColor: colors.border },
              ]}
              onPress={() => {
                setValidFrom(addDaysStr(0));
                setValidTo(addDaysStr(p.days));
              }}
            >
              <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>
                {p.lbl}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[
              styles.chip,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setDateTarget('from')}
          >
            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
              From: {validFrom}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.chip,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setDateTarget('to')}
          >
            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
              To: {validTo}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.printBtn, { backgroundColor: colors.cyan }]}
          onPress={handleSellToStudent}
        >
          <Ionicons name="checkmark-circle" size={16} color={colors.bg} />
          <Text style={[styles.printBtnText, { color: colors.bg }]}>
            Issue Coupons (#{sellSerialStart}–#
            {(parseInt(sellSerialStart || '1001', 10) || 1001) +
              Math.max(1, parseInt(sellCount || '9', 10) || 9) -
              1}
            )
          </Text>
        </TouchableOpacity>
      </View>

      {/* A4 Print */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="print" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            A4 Coupon Print &amp; Serial Generator (21 / Sheet)
          </Text>
        </View>
        <View style={styles.typeRow}>
          {COUPON_DEFINITIONS.map((c) => {
            const active = couponType === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.typeChip,
                  {
                    borderColor: c.colorHex,
                    backgroundColor: active ? c.bgHex : colors.card2,
                  },
                ]}
                onPress={() => setCouponType(c.id)}
              >
                <Text style={[styles.typeText, { color: colors.text }]}>
                  ₹{c.valueRs} {c.nameEn.split(' ')[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.lbl, { color: colors.muted }]}>
              Start Serial #
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              value={startSerial}
              onChangeText={setStartSerial}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.lbl, { color: colors.muted }]}>
              Cycle Label
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={cycleLabel}
              onChangeText={setCycleLabel}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.printBtn, { backgroundColor: colors.green }]}
          onPress={handlePrintA4}
        >
          <Ionicons name="document-text" size={16} color={colors.bg} />
          <Text style={[styles.printBtnText, { color: colors.bg }]}>
            Print A4 Sheet (#{startSerial}–#
            {(parseInt(startSerial || '1001', 10) || 1001) + 20})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active / Expiring / Searchable Coupons List */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="layers" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Active &amp; Expiring Coupons ({filteredBatches.length})
          </Text>
        </View>

        <TextInput
          style={[
            styles.input,
            {
              marginBottom: 8,
              backgroundColor: colors.card2,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder="Search by Student Name, Phone, or Serial #..."
          placeholderTextColor={colors.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <View style={[styles.rowGap, { marginBottom: 10, flexWrap: 'wrap' }]}>
          {(['all', 'active', 'expiring', 'expired'] as const).map((st) => (
            <TouchableOpacity
              key={st}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    statusFilter === st ? colors.cyan : colors.card2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setStatusFilter(st)}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '800',
                  color: statusFilter === st ? colors.bg : colors.text,
                }}
              >
                {st.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[
              styles.chip,
              { backgroundColor: colors.card2, borderColor: colors.amber },
            ]}
            onPress={() =>
              setSortBy((s) => (s === 'newest' ? 'expiring' : 'newest'))
            }
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: colors.amber }}>
              Sort: {sortBy.toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>

        {filteredBatches.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            No matching coupon batches.
          </Text>
        ) : (
          filteredBatches.slice(0, 15).map((b) => {
            const stage = b.stage ?? 'sold';
            const isExpired = !!b.validTo && today > b.validTo;
            const nextStage: Record<
              NonNullable<typeof b.stage>,
              NonNullable<typeof b.stage>
            > = {
              printed: 'stamped',
              stamped: 'sold',
              sold: 'destroyed',
              destroyed: 'destroyed',
            };
            return (
              <View
                key={b.id}
                style={[styles.batchRow, { borderColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.batchTitle, { color: colors.text }]}>
                    {b.bundleName}
                  </Text>
                  <Text style={[styles.batchSub, { color: colors.muted }]}>
                    {b.serialStart
                      ? `#${b.serialStart}–#${b.serialEnd} • `
                      : ''}
                    {b.studentPhone ? `${b.studentPhone} • ` : ''}
                    {b.validTo ? `Exp: ${b.validTo}` : b.cycleLabel}
                    {isExpired ? ' (EXPIRED)' : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.stagePill,
                    {
                      backgroundColor:
                        stage === 'destroyed' || isExpired
                          ? 'rgba(239,68,68,0.18)'
                          : 'rgba(34,211,238,0.16)',
                    },
                  ]}
                  onPress={() => updateCouponBatchStage(b.id, nextStage[stage])}
                >
                  <Text
                    style={[
                      styles.stageText,
                      {
                        color:
                          stage === 'destroyed' || isExpired
                            ? colors.red
                            : colors.cyan,
                      },
                    ]}
                  >
                    {stage.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </View>

      <DatePickerModal
        visible={dateTarget !== null}
        value={dateTarget === 'from' ? validFrom : validTo}
        onSelect={(d) => {
          if (dateTarget === 'from') setValidFrom(d);
          else setValidTo(d);
        }}
        onClose={() => setDateTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 13, fontWeight: '900' },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  typeText: { fontSize: 11, fontWeight: '800' },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  lbl: { fontSize: 11, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 8, padding: 9, fontWeight: '800' },
  printBtn: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  printBtnText: { fontSize: 13, fontWeight: '900' },
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  batchTitle: { fontSize: 13, fontWeight: '800' },
  batchSub: { fontSize: 11, marginTop: 2 },
  stagePill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  stageText: { fontSize: 10, fontWeight: '900' },
});
