import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COUPON_DEFINITIONS } from '../data/canteenConfig';
import { useCanteen } from '../store/canteenStore';

interface Props {
  visible: boolean;
  onClose: () => void;
}

type PageSize = 'A4' | 'A5' | 'A3';

const PAGE_LAYOUTS: Record<
  PageSize,
  { cols: number; rows: number; cssSize: string; label: string }
> = {
  A4: { cols: 4, rows: 10, cssSize: 'A4', label: 'A4 (40/page)' },
  A5: { cols: 3, rows: 7, cssSize: 'A5', label: 'A5 (21/page)' },
  A3: { cols: 6, rows: 14, cssSize: 'A3', label: 'A3 (84/page)' },
};

export const CouponPrintModal: React.FC<Props> = ({ visible, onClose }) => {
  const {
    colors,
    couponBatches,
    redeemedCouponLogs,
    activeCouponCycle,
    addCouponBatch,
  } = useCanteen();

  const [pageSize, setPageSize] = useState<PageSize>('A4');
  const [selectedTypeId, setSelectedTypeId] = useState(
    COUPON_DEFINITIONS[0]?.id ?? 'yellow_12'
  );
  const [pagesCount, setPagesCount] = useState('1');
  const [ownerLabel, setOwnerLabel] = useState('Student Batch');

  const nextSerialStart = useMemo(() => {
    const maxEnd = couponBatches.reduce(
      (max, b) => Math.max(max, b.serialEnd ?? 0),
      1000
    );
    return maxEnd + 1;
  }, [couponBatches]);

  const layout = PAGE_LAYOUTS[pageSize];
  const perPage = layout.cols * layout.rows;
  const totalCoupons = Math.max(1, (parseInt(pagesCount || '1', 10) || 1) * perPage);
  const serialEnd = nextSerialStart + totalCoupons - 1;
  const selectedDef =
    COUPON_DEFINITIONS.find((c) => c.id === selectedTypeId) ??
    COUPON_DEFINITIONS[0];

  const liveStats = useMemo(() => {
    const totalPrinted = couponBatches.reduce(
      (s, b) => s + (b.couponCount || 0),
      0
    );
    const totalUsed = redeemedCouponLogs.length;
    const activeInHands = Math.max(0, totalPrinted - totalUsed);
    return { totalPrinted, totalUsed, activeInHands };
  }, [couponBatches, redeemedCouponLogs]);

  const buildSheetHtml = (start: number, end: number) => {
    const cells: string[] = [];
    for (let s = start; s <= end; s++) {
      cells.push(`
        <div style="border:1px dashed #333;padding:4px;display:flex;flex-direction:column;justify-content:space-between;align-items:center;box-sizing:border-box;background:${selectedDef.colorHex}22;">
          <div style="font-size:9px;font-weight:900;color:#111;">CW KOTA CANTEEN</div>
          <div style="font-size:12px;font-weight:900;color:#000;">₹${selectedDef.valueRs} • ${selectedDef.nameEn}</div>
          <div style="font-size:10px;font-weight:800;color:#222;">#${s} | ${activeCouponCycle}</div>
        </div>
      `);
    }
    return `
      <html>
        <head>
          <style>
            @page { size: ${layout.cssSize}; margin: 4mm; }
            body { margin: 0; padding: 0; font-family: sans-serif; }
            .grid {
              display: grid;
              grid-template-columns: repeat(${layout.cols}, 1fr);
              grid-auto-rows: 26mm;
              gap: 1.5mm;
            }
          </style>
        </head>
        <body>
          <div class="grid">${cells.join('')}</div>
        </body>
      </html>
    `;
  };

  const handlePrintOrPdf = async (mode: 'print' | 'pdf') => {
    const start = nextSerialStart;
    const end = serialEnd;
    addCouponBatch({
      date: new Date().toISOString().slice(0, 10),
      bundleName: `${ownerLabel.trim() || 'Student Batch'} (#${start}-${end})`,
      cashReceivedRs: totalCoupons * selectedDef.valueRs,
      faceValueIssuedRs: totalCoupons * selectedDef.valueRs,
      couponCount: totalCoupons,
      serialStart: start,
      serialEnd: end,
      cycleLabel: activeCouponCycle,
      stage: 'printed',
    });

    const html = buildSheetHtml(start, end);
    try {
      if (mode === 'print') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: `Coupons_${pageSize}_${start}_${end}.pdf`,
          });
        } else {
          Alert.alert('PDF Saved', `Saved to: ${uri}`);
        }
      }
    } catch (e: any) {
      Alert.alert('Print Error', e?.message ?? 'Could not generate coupon sheet');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={{ color: colors.cyan, fontSize: 15, fontWeight: '900' }}>
              🖨️ Zero-Waste Coupon Print &amp; Live Tracker
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Live Active Coupons Summary */}
          <View
            style={[
              styles.statsBox,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
              Printed: {liveStats.totalPrinted} | Used: {liveStats.totalUsed} |{' '}
              <Text style={{ color: colors.green }}>
                Active in Hands: {liveStats.activeInHands}
              </Text>
            </Text>
          </View>

          {/* Page Size Selector */}
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 8, marginBottom: 4 }}>
            Page Size (Zero-Waste Full Sheet)
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['A4', 'A5', 'A3'] as PageSize[]).map((sz) => (
              <TouchableOpacity
                key={sz}
                style={[
                  styles.chip,
                  { flex: 1, alignItems: 'center', backgroundColor: colors.card2, borderColor: colors.border },
                  pageSize === sz && { backgroundColor: colors.cyan, borderColor: colors.cyan },
                ]}
                onPress={() => setPageSize(sz)}
              >
                <Text style={{ fontSize: 11, fontWeight: '900', color: pageSize === sz ? colors.bg : colors.text }}>
                  {PAGE_LAYOUTS[sz].label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Coupon Type Selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }} contentContainerStyle={{ gap: 6 }}>
            {COUPON_DEFINITIONS.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.chip,
                  { backgroundColor: colors.card2, borderColor: colors.border },
                  selectedTypeId === c.id && { backgroundColor: colors.amber, borderColor: colors.amber },
                ]}
                onPress={() => setSelectedTypeId(c.id)}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: selectedTypeId === c.id ? colors.bg : colors.text }}>
                  ₹{c.valueRs} {c.nameEn}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 10 }}>Pages</Text>
              <TextInput
                keyboardType="numeric"
                value={pagesCount}
                onChangeText={setPagesCount}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
              />
            </View>
            <View style={{ flex: 2 }}>
              <Text style={{ color: colors.muted, fontSize: 10 }}>Batch / Owner Label</Text>
              <TextInput
                value={ownerLabel}
                onChangeText={setOwnerLabel}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
              />
            </View>
          </View>

          <Text style={{ color: colors.green, fontSize: 11, fontWeight: '900', marginTop: 8 }}>
            Auto-Locked Serials (No Duplicates): #{nextSerialStart} – #{serialEnd} ({totalCoupons} coupons)
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: colors.cyan }]}
              onPress={() => handlePrintOrPdf('print')}
            >
              <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                Print &amp; Sync DB
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: colors.green }]}
              onPress={() => handlePrintOrPdf('pdf')}
            >
              <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                Save PDF &amp; Sync
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statsBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '700',
  },
  actionBtn: {
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
