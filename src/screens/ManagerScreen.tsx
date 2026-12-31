import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { AdminSettingsTab } from '../components/AdminSettingsTab';
import { CouponPrintSection } from '../components/CouponPrintSection';
import { CouponValidatorSection } from '../components/CouponValidatorSection';
import { DatePickerModal, TimePickerModal } from '../components/DateTimePickerModal';
import { CouponPrintModal } from '../components/CouponPrintModal';
import { StudentDuesSection } from '../components/StudentDuesSection';
import { useCanteen } from '../store/canteenStore';
import { FloorId, ShiftId } from '../types/canteen';
import {
  computeDemandRecommendations,
  detectActiveBreakSlot,
  generateReconciliationCsv,
  getFloorNameEn,
  summarizeUpiByFloorAndBreak,
} from '../utils/reconciliation';

type MgrTab =
  | 'overview'
  | 'audit'
  | 'supply'
  | 'coupons'
  | 'dues'
  | 'analytics'
  | 'settings';

type SortMode = 'newest' | 'variance' | 'sales';

export const ManagerScreen: React.FC = () => {
  const {
    language,
    setLanguage,
    colors,
    themeMode,
    toggleTheme,
    logout,
    floors,
    buildings,
    activeBuildingId,
    setActiveBuildingId,
    handoverVerifications,
    createHandoverLog,
    verifyHandoverByEmployee,
    staffMembers,
    breakSlots,
    records,
    alerts,
    supplies,
    transfers,
    couponBatches,
    menuItems,
    checklist,
    pendingSyncCount,
    cloudStatus,
    syncAllPending,
    refreshFromSupabase,
    updateAlertStatus,
    addSupplyDelivery,
    markVendorSupplyPaid,
    prebookings,
    addPrebooking,
    updatePrebookingStatus,
    recordStockTransfer,
    addCouponBatch,
    toggleMenuItemActive,
    updateChecklist,
    importCsvRecords,
    upiTransactions,
    importUpiStatementCsv,
    lockOpeningStock,
    getOrCreateDraftBreak,
    breakTargets,
    centralInventory,
    setFloorBreakTarget,
    adjustCentralInventory,
    adminSaveBreakCollection,
    deleteBreakRecord,
    resetDemoDay,
  } = useCanteen();

  const hi = language === 'hi';
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const [tab, setTab] = useState<MgrTab>('overview');
  const [overviewMode, setOverviewMode] = useState<'floor' | 'break'>('floor');
  const [floorFilter, setFloorFilter] = useState<FloorId | 'all'>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [breakFilter, setBreakFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [datePickerTarget, setDatePickerTarget] = useState<
    'audit' | 'supply' | 'anFrom' | 'anTo' | 'manual' | 'ffFrom' | 'ffTo' | null
  >(null);
  const [analyticsFromDate, setAnalyticsFromDate] = useState('');
  const [analyticsToDate, setAnalyticsToDate] = useState('');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<
    'all' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  >('daily');
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manDate, setManDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [manFloor, setManFloor] = useState<FloorId>('floor3');
  const [manBreak, setManBreak] = useState<string>(
    breakSlots[0]?.id ?? 'M_B1'
  );
  const [manStaff, setManStaff] = useState<string>(
    staffMembers.find((s) => s.role !== 'manager')?.id ?? 'manager'
  );
  const [manCash, setManCash] = useState('0');
  const [manUpi, setManUpi] = useState('0');
  const [manSmartbox, setManSmartbox] = useState('');
  const [manCpn, setManCpn] = useState('0');
  const [manExp, setManExp] = useState('0');
  const [fastFeedVisible, setFastFeedVisible] = useState(false);
  const [couponPrintModalOpen, setCouponPrintModalOpen] = useState(false);
  const [fastFeedFromDate, setFastFeedFromDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [fastFeedToDate, setFastFeedToDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [fastFeedGrid, setFastFeedGrid] = useState<
    Record<string, { cash: string; upi: string }>
  >({});
  const [cookBreakFilter, setCookBreakFilter] = useState<string>('all');
  const [cookFloorFilter, setCookFloorFilter] = useState<FloorId | 'all'>('all');
  const [cookManualQty, setCookManualQty] = useState<Record<string, string>>({});
  const [pbStudent, setPbStudent] = useState('');
  const [pbPhone, setPbPhone] = useState('');
  const [pbBatch, setPbBatch] = useState('');
  const [pbQty, setPbQty] = useState('1');
  const [supPhone, setSupPhone] = useState('');
  const [supPayStatus, setSupPayStatus] = useState<'paid' | 'due'>('paid');
  const [supDueDays, setSupDueDays] = useState('0');
  const [bldgModalVisible, setBldgModalVisible] = useState(false);
  const [upiModalVisible, setUpiModalVisible] = useState(false);
  const [csvModalVisible, setCsvModalVisible] = useState(false);
  const [supTimePickerOpen, setSupTimePickerOpen] = useState(false);
  const [supTime, setSupTime] = useState(() =>
    new Date().toTimeString().slice(0, 5)
  );
  const [supBreakId, setSupBreakId] = useState<string>(
    breakSlots[0]?.id ?? 'M_B1'
  );
  const [adminOpenFloor, setAdminOpenFloor] = useState<FloorId>('floor3');
  const [adminOpenBreak, setAdminOpenBreak] = useState<string>(
    breakSlots[0]?.id ?? 'M_B1'
  );
  const [adminOpenStock, setAdminOpenStock] = useState<Record<string, number>>(
    () =>
      getOrCreateDraftBreak(breakSlots[0]?.id ?? 'M_B1', 'floor3').openingStock
  );
  const [csvImportText, setCsvImportText] = useState('');
  const [upiCsvText, setUpiCsvText] = useState('');
  const [upiFallbackFloor, setUpiFallbackFloor] = useState<FloorId>('floor3');

  // Dynamic Supply form
  const [supBatch, setSupBatch] = useState<ShiftId>('morning');
  const [supDate, setSupDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [supVendor, setSupVendor] = useState('');
  const [supItemId, setSupItemId] = useState(menuItems[0]?.id ?? 'samosa');
  const [supQty, setSupQty] = useState('100');
  const [supRate, setSupRate] = useState(
    String(menuItems[0]?.costPrice ?? 7.5)
  );
  const [supTransport, setSupTransport] = useState('0');

  // Dynamic Transfer form
  const [trToFloor, setTrToFloor] = useState<FloorId>('floor3');
  const [trItemId, setTrItemId] = useState(menuItems[0]?.id ?? 'samosa');
  const [trQty, setTrQty] = useState('50');
  const [trBreakId, setTrBreakId] = useState(breakSlots[0]?.id ?? 'M_B1');

  // Coupon custom form
  const [cName, setCName] = useState('');
  const [cCash, setCCash] = useState('100');
  const [cVal, setCVal] = useState('108');

  const periodRecords = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return records.filter((r) => {
      if (floorFilter !== 'all' && r.floorId !== floorFilter) return false;
      if (breakFilter !== 'all' && r.breakId !== breakFilter) return false;
      if (analyticsPeriod === 'daily' && r.date !== todayIso) return false;
      if (analyticsPeriod === 'weekly') {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        if (r.date < d.toISOString().slice(0, 10)) return false;
      }
      if (analyticsPeriod === 'monthly') {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        if (r.date < d.toISOString().slice(0, 10)) return false;
      }
      if (analyticsPeriod === 'yearly') {
        const yrPrefix = String(new Date().getFullYear());
        if (!r.date.startsWith(yrPrefix)) return false;
      }
      if (analyticsFromDate && r.date < analyticsFromDate) return false;
      if (analyticsToDate && r.date > analyticsToDate) return false;
      return true;
    });
  }, [
    records,
    floorFilter,
    breakFilter,
    analyticsPeriod,
    analyticsFromDate,
    analyticsToDate,
  ]);

  const totals = useMemo(() => {
    const expected = periodRecords.reduce((s, r) => s + r.expectedRs, 0);
    const cash = periodRecords.reduce((s, r) => s + r.cashTotalRs, 0);
    const upi = periodRecords.reduce((s, r) => s + r.floorUpiRs, 0);
    const coupons = periodRecords.reduce((s, r) => s + r.couponsTotalRs, 0);
    const variance = periodRecords.reduce((s, r) => s + r.varianceRs, 0);
    const totalPayroll = staffMembers.reduce(
      (s, m) => s + m.monthlySalaryRs,
      0
    );
    const projectedMonthlyRev = Math.max(1, (cash + upi + coupons) * 26);
    const payrollPct = ((totalPayroll / projectedMonthlyRev) * 100).toFixed(1);
    return { expected, cash, upi, coupons, variance, totalPayroll, payrollPct };
  }, [periodRecords, staffMembers]);

  const couponTotals = useMemo(() => {
    const issuedCash = couponBatches.reduce((s, b) => s + b.cashReceivedRs, 0);
    const issuedVal = couponBatches.reduce(
      (s, b) => s + b.faceValueIssuedRs,
      0
    );
    const redeemed = records.reduce((s, r) => s + r.couponsTotalRs, 0);
    const liability = Math.max(0, issuedVal - redeemed);
    return { issuedCash, issuedVal, redeemed, liability };
  }, [couponBatches, records]);

  const demandRecs = useMemo(
    () => computeDemandRecommendations(records),
    [records]
  );

  const upiBuckets = useMemo(
    () => summarizeUpiByFloorAndBreak(upiTransactions),
    [upiTransactions]
  );

  const filteredRecords = useMemo(() => {
    let list = records.filter((r) => {
      if (floorFilter !== 'all' && r.floorId !== floorFilter) return false;
      if (staffFilter !== 'all' && r.staffId !== staffFilter) return false;
      if (breakFilter !== 'all' && r.breakId !== breakFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      return true;
    });
    if (sortMode === 'variance') {
      list = [...list].sort((a, b) => a.varianceRs - b.varianceRs);
    } else if (sortMode === 'sales') {
      list = [...list].sort((a, b) => b.actualTotalRs - a.actualTotalRs);
    }
    return list;
  }, [records, floorFilter, staffFilter, breakFilter, dateFilter, sortMode]);

  const handleExportCsv = async () => {
    const csv = generateReconciliationCsv(filteredRecords);
    const filename = `careerwill-canteen-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    if (Platform.OS === 'web') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      return;
    }

    try {
      const path = `${FileSystem.documentDirectory}${filename}`;
      await FileSystem.writeAsStringAsync(path, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(path);
      } else {
        Alert.alert('CSV Saved', `Saved to ${path}`);
      }
    } catch {
      Alert.alert('Export Error', 'Could not export CSV file.');
    }
  };

  const activeBuilding =
    buildings.find((b) => b.id === activeBuildingId) ?? buildings[0];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="analytics" size={18} color={colors.cyan} />
            <Text style={[styles.topTitle, { color: colors.text }]}>
              {hi ? 'मैनेजर डैशबोर्ड' : 'Manager Dashboard'}
            </Text>
          </View>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}
            onPress={() => setBldgModalVisible(true)}
          >
            <Ionicons name="business" size={12} color={colors.cyan} />
            <Text style={[styles.topSub, { color: colors.cyan, marginTop: 0 }]}>
              {activeBuilding?.name ?? 'Building'} ({activeBuilding?.code})
            </Text>
            <Ionicons name="chevron-down" size={12} color={colors.cyan} />
          </TouchableOpacity>
        </View>
        <View style={styles.topActions}>
          {pendingSyncCount > 0 && (
            <TouchableOpacity
              style={[
                styles.pillBtn,
                { backgroundColor: colors.card2, borderColor: colors.amber },
              ]}
              onPress={syncAllPending}
            >
              <Text style={[styles.pillText, { color: colors.amber }]}>
                Sync ({pendingSyncCount})
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={toggleTheme}
          >
            <Ionicons
              name={themeMode === 'dark' ? 'sunny' : 'moon'}
              size={14}
              color={colors.amber}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => refreshFromSupabase()}
          >
            <Ionicons name="refresh" size={14} color={colors.cyan} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.pillBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setLanguage(hi ? 'en' : 'hi')}
          >
            <Text style={[styles.pillText, { color: colors.text }]}>
              {hi ? 'EN' : 'हिंदी'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.logoutBtn, { borderColor: colors.red }]}
            onPress={logout}
          >
            <Ionicons name="log-out-outline" size={16} color={colors.red} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabStrip}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}
      >
        {(
          [
            { id: 'overview', label: hi ? 'ओवरव्यू' : 'Overview' },
            { id: 'audit', label: hi ? 'हिसाब / CSV' : 'Audit & CSV' },
            { id: 'supply', label: hi ? 'सप्लाई / स्टॉक' : 'Supply & Stock' },
            { id: 'coupons', label: hi ? 'कूपन' : 'Coupons' },
            { id: 'dues', label: hi ? 'बकाया' : 'Dues' },
            { id: 'analytics', label: hi ? 'एनालिटिक्स' : 'Analytics' },
            { id: 'settings', label: hi ? 'सेटिंग्स' : 'Admin' },
          ] as { id: MgrTab; label: string }[]
        ).map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[
                styles.tabBtn,
                { backgroundColor: colors.card, borderColor: colors.border },
                active && {
                  backgroundColor: colors.cyan,
                  borderColor: colors.cyan,
                },
              ]}
              onPress={() => setTab(t.id)}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? colors.bg : colors.muted },
                  active && { fontWeight: '900' },
                ]}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ padding: 14, paddingBottom: 60 }}
      >
        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {tab === 'overview' && (
          <View>
            {/* Daily / Weekly / Monthly View Chips */}
            <View style={[styles.rowGap, { marginBottom: 10 }]}>
              {(['all', 'daily', 'weekly', 'monthly', 'yearly'] as const).map((per) => (
                <TouchableOpacity
                  key={per}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    analyticsPeriod === per && {
                      backgroundColor: colors.green,
                      borderColor: colors.green,
                    },
                  ]}
                  onPress={() => setAnalyticsPeriod(per)}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: analyticsPeriod === per ? colors.bg : colors.text,
                    }}
                  >
                    {per.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.kpiGrid}>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  {hi ? 'अनुमानित बिक्री' : 'Expected Stock'}
                </Text>
                <Text style={[styles.kpiVal, { color: colors.amber }]}>
                  ₹{totals.expected}
                </Text>
              </View>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  {hi ? 'नकद' : 'Total Cash'}
                </Text>
                <Text style={[styles.kpiVal, { color: colors.green }]}>
                  ₹{totals.cash}
                </Text>
              </View>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  {hi ? 'कुल UPI' : 'Total UPI'}
                </Text>
                <Text style={[styles.kpiVal, { color: colors.cyan }]}>
                  ₹{totals.upi}
                </Text>
              </View>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  {hi ? 'कुल अंतर' : 'Net Variance'}
                </Text>
                <Text
                  style={[
                    styles.kpiVal,
                    {
                      color:
                        totals.variance < -30
                          ? colors.red
                          : totals.variance < 0
                          ? colors.amber
                          : colors.green,
                    },
                  ]}
                >
                  {totals.variance >= 0 ? '+' : '-'}₹
                  {Math.abs(totals.variance)}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.titleRow}>
                <Ionicons name="notifications" size={16} color={colors.red} />
                <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                  {hi ? 'फ़्लोर रिफिल अलर्ट (कम माल)' : 'Live Refill Alerts (Low)'} (
                  {alerts.filter((a) => a.alertType !== 'excess' && a.status !== 'resolved').length})
                </Text>
              </View>
              {alerts.filter((a) => a.alertType !== 'excess').length === 0 ? (
                <Text style={[styles.mutedText, { color: colors.muted }]}>
                  {hi ? 'अभी कोई अलर्ट नहीं है।' : 'No active refill alerts.'}
                </Text>
              ) : (
                alerts
                  .filter((a) => a.alertType !== 'excess')
                  .map((al) => (
                    <View
                      key={al.id}
                      style={[styles.alertRow, { borderColor: colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.alertMsg, { color: colors.red }]}>
                          [{al.timestamp}] {al.messageHi}
                        </Text>
                        <Text style={[styles.mutedText, { color: colors.muted }]}>
                          {al.staffName} • {al.status.toUpperCase()}
                        </Text>
                      </View>
                      {al.status !== 'resolved' && (
                        <TouchableOpacity
                          style={[
                            styles.smallBtn,
                            { backgroundColor: colors.amber },
                          ]}
                          onPress={() =>
                            updateAlertStatus(
                              al.id,
                              al.status === 'open' ? 'dispatched' : 'resolved'
                            )
                          }
                        >
                          <Text
                            style={[styles.smallBtnText, { color: colors.bg }]}
                          >
                            {al.status === 'open' ? 'Dispatch' : 'Resolve'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
              )}
            </View>

            {/* Live Excess Stock Alerts */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.titleRow}>
                <Ionicons name="swap-horizontal" size={16} color={colors.green} />
                <Text style={[styles.cardTitle, { color: colors.green }]}>
                  {hi ? 'अतिरिक्त माल अलर्ट (Excess)' : 'Live Excess Stock Alerts'} (
                  {alerts.filter((a) => a.alertType === 'excess' && a.status !== 'resolved').length})
                </Text>
              </View>
              {alerts.filter((a) => a.alertType === 'excess').length === 0 ? (
                <Text style={[styles.mutedText, { color: colors.muted }]}>
                  No excess stock alerts right now.
                </Text>
              ) : (
                alerts
                  .filter((a) => a.alertType === 'excess')
                  .map((al) => (
                    <View
                      key={al.id}
                      style={[styles.alertRow, { borderColor: colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.green }}>
                          [{al.timestamp}] {al.messageHi}
                        </Text>
                        <Text style={[styles.mutedText, { color: colors.muted }]}>
                          {al.staffName}
                          {al.claimedByFloor ? ` → Claimed by ${al.claimedByFloor}` : ''}
                        </Text>
                      </View>
                      {al.status !== 'resolved' && (
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: colors.cyan }]}
                          onPress={() => updateAlertStatus(al.id, 'resolved')}
                        >
                          <Text style={[styles.smallBtnText, { color: colors.bg }]}>
                            Done
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
              )}
            </View>

            <View style={[styles.rowBetween, { marginBottom: 8 }]}>
              <Text style={[styles.cardTitle, { color: colors.cyan, marginBottom: 0 }]}>
                {overviewMode === 'floor'
                  ? hi
                    ? 'फ़्लोर-वाइज स्थिति'
                    : 'Floor-Wise Collection'
                  : hi
                  ? 'ब्रेक-वाइज कलेक्शन'
                  : 'Per-Break Collection'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        overviewMode === 'floor' ? colors.cyan : colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setOverviewMode('floor')}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '900',
                      color: overviewMode === 'floor' ? colors.bg : colors.text,
                    }}
                  >
                    Per Floor
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        overviewMode === 'break' ? colors.cyan : colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setOverviewMode('break')}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '900',
                      color: overviewMode === 'break' ? colors.bg : colors.text,
                    }}
                  >
                    Per Break
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => setDatePickerTarget('anFrom')}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.text }}>
                  From: {analyticsFromDate || 'Any'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => setDatePickerTarget('anTo')}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.text }}>
                  To: {analyticsToDate || 'Any'}
                </Text>
              </TouchableOpacity>
              {floors.map((fl) => (
                <TouchableOpacity
                  key={fl.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    floorFilter === fl.id && {
                      backgroundColor: colors.cyan,
                      borderColor: colors.cyan,
                    },
                  ]}
                  onPress={() =>
                    setFloorFilter((p) => (p === fl.id ? 'all' : fl.id))
                  }
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: floorFilter === fl.id ? colors.bg : colors.text,
                    }}
                  >
                    {fl.shortLabel}
                  </Text>
                </TouchableOpacity>
              ))}
              {breakSlots.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    breakFilter === b.id && {
                      backgroundColor: colors.amber,
                      borderColor: colors.amber,
                    },
                  ]}
                  onPress={() =>
                    setBreakFilter((p) => (p === b.id ? 'all' : b.id))
                  }
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: breakFilter === b.id ? colors.bg : colors.text,
                    }}
                  >
                    B{b.breakNumber}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {overviewMode === 'break' &&
              breakSlots
                .filter((b) => breakFilter === 'all' || b.id === breakFilter)
                .map((b) => {
                  const bRecs = periodRecords.filter((r) => r.breakId === b.id);
                  const bCash = bRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                  const bUpi = bRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                  const bCpn = bRecs.reduce((s, r) => s + r.couponsTotalRs, 0);
                  const bTot = bCash + bUpi + bCpn;
                  const bVar = bRecs.reduce((s, r) => s + r.varianceRs, 0);
                  return (
                    <View
                      key={b.id}
                      style={[
                        styles.floorCard,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.floorCardTitle, { color: colors.text }]}>
                          {hi ? b.labelHi : b.labelEn}
                        </Text>
                        <Text style={[styles.mutedText, { color: colors.muted }]}>
                          Cash: ₹{bCash} • UPI: ₹{bUpi} • Cpn: ₹{bCpn}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.floorAmt, { color: colors.text }]}>
                          ₹{bTot}
                        </Text>
                        <Text
                          style={[
                            styles.floorVar,
                            { color: bVar < 0 ? colors.red : colors.green },
                          ]}
                        >
                          {bVar >= 0 ? 'OK' : `Short ₹${Math.abs(bVar)}`}
                        </Text>
                      </View>
                    </View>
                  );
                })}

            {overviewMode === 'floor' &&
              floors
                .filter((fl) => floorFilter === 'all' || fl.id === floorFilter)
                .map((fl) => {
                  const flRecs = periodRecords.filter((r) => r.floorId === fl.id);
              const flSales = flRecs.reduce((s, r) => s + r.actualTotalRs, 0);
              const flVar = flRecs.reduce((s, r) => s + r.varianceRs, 0);
              const badgeColor =
                flVar < -30
                  ? colors.red
                  : flVar < 0
                  ? colors.amber
                  : colors.green;
              return (
                <View
                  key={fl.id}
                  style={[
                    styles.floorCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[styles.floorDot, { backgroundColor: fl.color }]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.floorCardTitle, { color: colors.text }]}
                    >
                      {hi ? fl.nameHi : fl.nameEn}
                    </Text>
                    <Text style={[styles.mutedText, { color: colors.muted }]}>
                      UPI ID: {fl.merchantSubId} • {hi ? 'ब्रेक' : 'Breaks'}:{' '}
                      {flRecs.length}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.floorAmt, { color: colors.text }]}>
                      ₹{flSales}
                    </Text>
                    <Text style={[styles.floorVar, { color: badgeColor }]}>
                      {flVar >= 0
                        ? 'OK'
                        : `${hi ? 'कम' : 'Short'} ₹${Math.abs(flVar)}`}
                    </Text>
                  </View>
                </View>
              );
            })}

            {/* Combined Break-by-Break Graph & Floor Revenue Mix in Overview (2-col on wide/landscape) */}
            <View
              style={
                isWide
                  ? { flexDirection: 'row', gap: 12, alignItems: 'flex-start' }
                  : undefined
              }
            >
              <View
                style={[
                  styles.card,
                  isWide && { flex: 1 },
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                  {analyticsPeriod === 'weekly'
                    ? 'Weekly Cash vs UPI (M – Su)'
                    : analyticsPeriod === 'monthly'
                    ? 'Monthly Calendar (Cash & UPI)'
                    : analyticsPeriod === 'yearly'
                    ? `Yearly Sales (${new Date().getFullYear()} • Jan – Dec)`
                    : `Break-by-Break Cash vs UPI (${periodRecords.length} breaks)`}
                </Text>
                {analyticsPeriod === 'yearly' ? (
                  (() => {
                    const yr = new Date().getFullYear();
                    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    const monthsData = monthNames.map((mName, idx) => {
                      const prefix = `${yr}-${String(idx + 1).padStart(2, '0')}`;
                      const mRecs = periodRecords.filter((r) => r.date.startsWith(prefix));
                      const cash = mRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                      const upi = mRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                      return { key: prefix, label: mName, cash, upi };
                    });
                    const maxVal = Math.max(1, ...monthsData.map((x) => x.cash + x.upi));
                    return (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'flex-end',
                            height: 150,
                            paddingTop: 14,
                            gap: 10,
                          }}
                        >
                          {monthsData.map((md) => {
                            const hCash = Math.max(3, Math.round((md.cash / maxVal) * 72));
                            const hUpi = Math.max(3, Math.round((md.upi / maxVal) * 72));
                            return (
                              <View key={md.key} style={{ width: 32, alignItems: 'center', gap: 2 }}>
                                <Text style={{ fontSize: 7, color: colors.cyan, fontWeight: '800' }}>
                                  U:{md.upi}
                                </Text>
                                <Text style={{ fontSize: 7, color: colors.green, fontWeight: '800' }}>
                                  C:{md.cash}
                                </Text>
                                <View style={{ alignItems: 'center' }}>
                                  <View style={{ width: 12, height: hUpi, backgroundColor: colors.cyan, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                                  <View style={{ width: 12, height: hCash, backgroundColor: colors.green }} />
                                </View>
                                <Text style={{ fontSize: 9, color: colors.text, fontWeight: '900' }}>
                                  {md.label}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </ScrollView>
                    );
                  })()
                ) : analyticsPeriod === 'weekly' ? (
                  (() => {
                    const now = new Date();
                    const dayIdx = (now.getDay() + 6) % 7; // 0=Mon..6=Sun
                    const mon = new Date(now);
                    mon.setDate(now.getDate() - dayIdx);
                    const dayLabels = ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'];
                    const weekDays = dayLabels.map((lbl, i) => {
                      const d = new Date(mon);
                      d.setDate(mon.getDate() + i);
                      const iso = d.toISOString().slice(0, 10);
                      const dRecs = periodRecords.filter((r) => r.date === iso);
                      const cash = dRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                      const upi = dRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                      return { key: iso, label: lbl, cash, upi };
                    });
                    const maxVal = Math.max(1, ...weekDays.map((x) => x.cash + x.upi));
                    return (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-end',
                          justifyContent: 'space-between',
                          height: 140,
                          paddingTop: 14,
                        }}
                      >
                        {weekDays.map((wd) => {
                          const hCash = Math.max(3, Math.round((wd.cash / maxVal) * 72));
                          const hUpi = Math.max(3, Math.round((wd.upi / maxVal) * 72));
                          return (
                            <View key={wd.key} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                              <Text style={{ fontSize: 8, color: colors.cyan, fontWeight: '800' }}>
                                U:{wd.upi}
                              </Text>
                              <Text style={{ fontSize: 8, color: colors.green, fontWeight: '800' }}>
                                C:{wd.cash}
                              </Text>
                              <View style={{ alignItems: 'center' }}>
                                <View
                                  style={{
                                    width: 12,
                                    height: hUpi,
                                    backgroundColor: colors.cyan,
                                    borderTopLeftRadius: 3,
                                    borderTopRightRadius: 3,
                                  }}
                                />
                                <View
                                  style={{
                                    width: 12,
                                    height: hCash,
                                    backgroundColor: colors.green,
                                  }}
                                />
                              </View>
                              <Text style={{ fontSize: 10, color: colors.text, fontWeight: '900' }}>
                                {wd.label}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    );
                  })()
                ) : analyticsPeriod === 'monthly' ? (
                  (() => {
                    const now = new Date();
                    const yr = now.getFullYear();
                    const mo = now.getMonth();
                    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
                    const moPrefix = `${yr}-${String(mo + 1).padStart(2, '0')}`;
                    const cells = Array.from({ length: daysInMonth }, (_, idx) => {
                      const dayNum = idx + 1;
                      const iso = `${moPrefix}-${String(dayNum).padStart(2, '0')}`;
                      const dRecs = periodRecords.filter((r) => r.date === iso);
                      const cash = dRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                      const upi = dRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                      return { dayNum, iso, cash, upi };
                    });
                    return (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {cells.map((c) => (
                          <View
                            key={c.iso}
                            style={{
                              width: '13%',
                              minWidth: 42,
                              padding: 4,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: colors.border,
                              backgroundColor:
                                c.cash + c.upi > 0 ? colors.card2 : colors.bg,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '900', color: colors.text }}>
                              {c.dayNum}
                            </Text>
                            <Text style={{ fontSize: 8, fontWeight: '800', color: colors.green }}>
                              C:{c.cash}
                            </Text>
                            <Text style={{ fontSize: 8, fontWeight: '800', color: colors.cyan }}>
                              U:{c.upi}
                            </Text>
                          </View>
                        ))}
                      </View>
                    );
                  })()
                ) : (
                  (() => {
                    const yestD = new Date();
                    yestD.setDate(yestD.getDate() - 1);
                    const yestIso = yestD.toISOString().slice(0, 10);
                    const wkD = new Date();
                    wkD.setDate(wkD.getDate() - 7);
                    const wkIso = wkD.toISOString().slice(0, 10);
                    const breakTotals = breakSlots.map((b) => {
                      const bRecs = periodRecords.filter((r) => r.breakId === b.id);
                      const cash = bRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                      const upi = bRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                      const yestVal = records
                        .filter((r) => r.breakId === b.id && r.date === yestIso)
                        .reduce((s, r) => s + r.cashTotalRs + r.floorUpiRs, 0);
                      const wkRecs = records.filter(
                        (r) => r.breakId === b.id && r.date >= wkIso
                      );
                      const wkDays = new Set(wkRecs.map((r) => r.date)).size || 1;
                      const wkAvg = Math.round(
                        wkRecs.reduce((s, r) => s + r.cashTotalRs + r.floorUpiRs, 0) / wkDays
                      );
                      const cur = cash + upi;
                      const deltaPct = wkAvg > 0 ? Math.round(((cur - wkAvg) / wkAvg) * 100) : 0;
                      return { id: b.id, label: `B${b.breakNumber}`, cash, upi, yestVal, wkAvg, deltaPct };
                    });
                    const maxVal = Math.max(
                      1,
                      ...breakTotals.map((x) => Math.max(x.cash + x.upi, x.yestVal, x.wkAvg))
                    );
                    return (
                      <View>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'flex-end',
                            justifyContent: 'space-between',
                            height: 155,
                            paddingTop: 14,
                          }}
                        >
                          {breakTotals.map((bt) => {
                            const hCash = Math.max(3, Math.round((bt.cash / maxVal) * 72));
                            const hUpi = Math.max(3, Math.round((bt.upi / maxVal) * 72));
                            const hYest = Math.max(3, Math.round((bt.yestVal / maxVal) * 72));
                            const hAvg = Math.max(3, Math.round((bt.wkAvg / maxVal) * 72));
                            return (
                              <View
                                key={bt.id}
                                style={{ flex: 1, alignItems: 'center', gap: 2 }}
                              >
                                <Text style={{ fontSize: 8, color: bt.deltaPct < -15 ? colors.red : colors.green, fontWeight: '900' }}>
                                  {bt.deltaPct >= 0 ? `+${bt.deltaPct}%` : `${bt.deltaPct}%`}
                                </Text>
                                <Text style={{ fontSize: 8, color: colors.cyan, fontWeight: '800' }}>
                                  U:{bt.upi}
                                </Text>
                                <Text style={{ fontSize: 8, color: colors.green, fontWeight: '800' }}>
                                  C:{bt.cash}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
                                  <View style={{ alignItems: 'center' }}>
                                    <View style={{ width: 8, height: hUpi, backgroundColor: colors.cyan, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                                    <View style={{ width: 8, height: hCash, backgroundColor: colors.green }} />
                                  </View>
                                  <View style={{ width: 4, height: hYest, backgroundColor: colors.muted, borderRadius: 2 }} />
                                  <View style={{ width: 4, height: hAvg, backgroundColor: colors.amber, borderRadius: 2 }} />
                                </View>
                                <Text style={{ fontSize: 10, color: colors.text, fontWeight: '900' }}>
                                  {bt.label}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                        <Text style={{ fontSize: 9, color: colors.muted, marginTop: 4 }}>
                          Bars: Cyan/Green = Today | Grey = Yesterday | Amber = 7-Day Avg
                        </Text>
                      </View>
                    );
                  })()
                )}
              </View>

              <View
                style={[
                  styles.card,
                  isWide && { flex: 1 },
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                  Floor Revenue &amp; Collection Mix (vs Yesterday &amp; Avg)
                </Text>
                {(() => {
                  const yestD = new Date();
                  yestD.setDate(yestD.getDate() - 1);
                  const yestIso = yestD.toISOString().slice(0, 10);
                  const maxFloorVal = Math.max(
                    1,
                    ...floors.map((fl) => {
                      const flRecs = periodRecords.filter((r) => r.floorId === fl.id);
                      const rev = flRecs.reduce((s, r) => s + r.actualTotalRs, 0);
                      const yestRev = records
                        .filter((r) => r.floorId === fl.id && r.date === yestIso)
                        .reduce((s, r) => s + r.actualTotalRs, 0);
                      const allFlRecs = records.filter((r) => r.floorId === fl.id);
                      const days = new Set(allFlRecs.map((r) => r.date)).size || 1;
                      const avgRev = Math.round(
                        allFlRecs.reduce((s, r) => s + r.actualTotalRs, 0) / days
                      );
                      return Math.max(rev, yestRev, avgRev);
                    })
                  );
                  return floors.map((fl) => {
                    const flRecs = periodRecords.filter((r) => r.floorId === fl.id);
                    const rev = flRecs.reduce((s, r) => s + r.actualTotalRs, 0);
                    const yestRev = records
                      .filter((r) => r.floorId === fl.id && r.date === yestIso)
                      .reduce((s, r) => s + r.actualTotalRs, 0);
                    const allFlRecs = records.filter((r) => r.floorId === fl.id);
                    const days = new Set(allFlRecs.map((r) => r.date)).size || 1;
                    const avgRev = Math.round(
                      allFlRecs.reduce((s, r) => s + r.actualTotalRs, 0) / days
                    );
                    const wCur = Math.round((rev / maxFloorVal) * 100);
                    const wYest = Math.round((yestRev / maxFloorVal) * 100);
                    const wAvg = Math.round((avgRev / maxFloorVal) * 100);
                    return (
                      <View key={fl.id} style={{ marginBottom: 10 }}>
                        <View style={styles.rowBetween}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                            {fl.nameEn}
                          </Text>
                          <Text style={{ color: colors.cyan, fontWeight: '900', fontSize: 11 }}>
                            ₹{rev} | Yest: ₹{yestRev} | Avg: ₹{avgRev}
                          </Text>
                        </View>
                        <View style={{ height: 6, backgroundColor: colors.card2, borderRadius: 4, marginTop: 4 }}>
                          <View style={{ height: 6, width: `${wCur}%`, backgroundColor: fl.color, borderRadius: 4 }} />
                        </View>
                        <View style={{ height: 4, backgroundColor: colors.card2, borderRadius: 3, marginTop: 2 }}>
                          <View style={{ height: 4, width: `${wYest}%`, backgroundColor: colors.amber, borderRadius: 3 }} />
                        </View>
                        <View style={{ height: 4, backgroundColor: colors.card2, borderRadius: 3, marginTop: 2 }}>
                          <View style={{ height: 4, width: `${wAvg}%`, backgroundColor: colors.muted, borderRadius: 3 }} />
                        </View>
                      </View>
                    );
                  });
                })()}
              </View>
            </View>
          </View>
        )}

        {/* ==================== TAB 2: AUDIT & CSV ==================== */}
        {tab === 'audit' && (
          <View>
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[
                    styles.primarySmall,
                    { backgroundColor: colors.cyan },
                  ]}
                  onPress={handleExportCsv}
                >
                  <Ionicons name="download" size={14} color={colors.bg} />
                  <Text style={[styles.primarySmallText, { color: colors.bg }]}>
                    CSV
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.primarySmall,
                    { backgroundColor: colors.cyan },
                  ]}
                  onPress={async () => {
                    const html = `<html><body style="font-family:sans-serif;padding:16px"><h2>CareerWill Kota Canteen — Reconciliation Report</h2><p>Expected: ₹${totals.expected} | Cash: ₹${totals.cash} | UPI: ₹${totals.upi} | Variance: ₹${totals.variance}</p><table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:12px"><tr><th>Date</th><th>Floor</th><th>Break</th><th>Staff</th><th>Expected</th><th>Cash</th><th>UPI</th><th>Coupons</th><th>Variance</th><th>Status</th></tr>${filteredRecords
                      .map(
                        (r) =>
                          `<tr><td>${r.date}</td><td>${getFloorNameEn(r.floorId)}</td><td>${r.breakLabel}</td><td>${r.staffName}</td><td>₹${r.expectedRs}</td><td>₹${r.cashTotalRs}</td><td>₹${r.floorUpiRs}</td><td>₹${r.couponsTotalRs}</td><td>₹${r.varianceRs}</td><td>${r.status}</td></tr>`
                      )
                      .join('')}</table></body></html>`;
                    await Print.printAsync({ html });
                  }}
                >
                  <Ionicons name="print" size={14} color={colors.bg} />
                  <Text style={[styles.primarySmallText, { color: colors.bg }]}>
                    PDF
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.primarySmall,
                    { backgroundColor: colors.green },
                  ]}
                  onPress={() => setUpiModalVisible(true)}
                >
                  <Ionicons name="qr-code" size={15} color={colors.bg} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.primarySmall,
                    { backgroundColor: colors.amber },
                  ]}
                  onPress={() => setCsvModalVisible(true)}
                >
                  <Ionicons name="cloud-upload" size={15} color={colors.bg} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.dangerSmall}
                onPress={() =>
                  Alert.alert('Reset Day?', 'Clear all break records?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Reset', style: 'destructive', onPress: resetDemoDay },
                  ])
                }
              >
                <Text style={[styles.dangerSmallText, { color: colors.red }]}>
                  Clear Day
                </Text>
              </TouchableOpacity>
            </View>

            {/* Date Filter, Manual Entry & Sort Controls */}
            <View style={[styles.rowGap, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.cyan, borderColor: colors.cyan },
                ]}
                onPress={() => {
                  const targetDate = dateFilter || new Date().toISOString().slice(0, 10);
                  setFastFeedFromDate(targetDate);
                  setFastFeedToDate(targetDate);
                  const initGrid: Record<string, { cash: string; upi: string }> = {};
                  breakSlots.forEach((b) => {
                    floors.forEach((fl) => {
                      const rec = records.find(
                        (r) => r.date === targetDate && r.breakId === b.id && r.floorId === fl.id
                      );
                      initGrid[`${b.id}__${fl.id}`] = {
                        cash: rec ? String(rec.cashTotalRs) : '',
                        upi: rec ? String(rec.floorUpiRs) : '',
                      };
                    });
                  });
                  setFastFeedGrid(initGrid);
                  setFastFeedVisible(true);
                }}
              >
                <Text style={{ color: colors.bg, fontSize: 11, fontWeight: '900' }}>
                  ⚡ Fast Feed
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.green, borderColor: colors.green },
                ]}
                onPress={() => {
                  setManDate(dateFilter || new Date().toISOString().slice(0, 10));
                  setManFloor(floors[0]?.id ?? 'basement');
                  setManBreak(breakSlots[0]?.id ?? 'M_B1');
                  setManStaff(staffMembers[0]?.id ?? '');
                  setManCash('0');
                  setManUpi('0');
                  setManSmartbox('');
                  setManCpn('0');
                  setManExp('0');
                  setManualModalVisible(true);
                }}
              >
                <Text style={{ color: colors.bg, fontSize: 11, fontWeight: '900' }}>
                  + Manual
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => setDatePickerTarget('audit')}
              >
                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                  Date: {dateFilter || 'All Dates'}
                </Text>
              </TouchableOpacity>
              {!!dateFilter && (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.red },
                  ]}
                  onPress={() => setDateFilter('')}
                >
                  <Text style={{ color: colors.red, fontSize: 11, fontWeight: '800' }}>
                    Clear Date
                  </Text>
                </TouchableOpacity>
              )}
              {(['newest', 'variance', 'sales'] as SortMode[]).map((sm) => (
                <TouchableOpacity
                  key={sm}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    sortMode === sm && {
                      backgroundColor: colors.amber,
                      borderColor: colors.amber,
                    },
                  ]}
                  onPress={() => setSortMode(sm)}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: sortMode === sm ? colors.bg : colors.text,
                    }}
                  >
                    {sm.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginVertical: 10 }}
              contentContainerStyle={{ gap: 6 }}
            >
              {(['all', ...floors.map((f) => f.id)] as const).map((fid) => (
                <TouchableOpacity
                  key={fid}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    floorFilter === fid && {
                      backgroundColor: colors.cyan,
                      borderColor: colors.cyan,
                    },
                  ]}
                  onPress={() => setFloorFilter(fid)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: floorFilter === fid ? colors.bg : colors.text },
                    ]}
                  >
                    {fid === 'all' ? 'All Floors' : getFloorNameEn(fid)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Break Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  breakFilter === 'all' && {
                    backgroundColor: colors.amber,
                    borderColor: colors.amber,
                  },
                ]}
                onPress={() => setBreakFilter('all')}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: breakFilter === 'all' ? colors.bg : colors.text,
                  }}
                >
                  All Breaks
                </Text>
              </TouchableOpacity>
              {breakSlots.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    breakFilter === b.id && {
                      backgroundColor: colors.amber,
                      borderColor: colors.amber,
                    },
                  ]}
                  onPress={() => setBreakFilter(b.id)}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: breakFilter === b.id ? colors.bg : colors.text,
                    }}
                  >
                    {b.labelEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Staff Filter
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  staffFilter === 'all' && {
                    backgroundColor: colors.cyan,
                    borderColor: colors.cyan,
                  },
                ]}
                onPress={() => setStaffFilter('all')}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: staffFilter === 'all' ? colors.bg : colors.text,
                  }}
                >
                  All Staff
                </Text>
              </TouchableOpacity>
              {staffMembers
                .filter((s) => s.role !== 'manager')
                .map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      staffFilter === s.id && {
                        backgroundColor: colors.cyan,
                        borderColor: colors.cyan,
                      },
                    ]}
                    onPress={() => setStaffFilter(s.id)}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: staffFilter === s.id ? colors.bg : colors.text,
                      }}
                    >
                      {s.nameEn}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView> */}

            {upiBuckets.length > 0 && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                  Imported UPI Breakdown (Floor × Break)
                </Text>
                {upiBuckets.slice(0, 8).map((b, i) => (
                  <Text
                    key={i}
                    style={{ color: colors.text, fontSize: 11, marginTop: 4 }}
                  >
                    • {getFloorNameEn(b.floorId)} • {b.breakId} — {b.count} txns
                    = <Text style={{ color: colors.cyan, fontWeight: '900' }}>₹{b.totalRs}</Text>
                  </Text>
                ))}
              </View>
            )}

            {filteredRecords.length === 0 ? (
              <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 12 }}>
                No records match the current filters.
              </Text>
            ) : (
              filteredRecords.map((r) => {
                const badgeColor =
                  r.status === 'SHORTFALL'
                    ? colors.red
                    : r.status === 'CHECK'
                    ? colors.amber
                    : colors.green;
                return (
                  <View
                    key={r.id}
                    style={[
                      styles.auditCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={[styles.auditHead, { color: colors.text }]}>
                        {getFloorNameEn(r.floorId)} • {r.breakLabel}
                      </Text>
                      <Text style={[styles.statusPill, { color: badgeColor }]}>
                        {r.status}
                      </Text>
                    </View>
                    <Text style={[styles.mutedText, { color: colors.muted }]}>
                      {r.date} • {r.staffName} • Sync: {r.syncStatus.toUpperCase()}
                    </Text>
                    <View
                      style={[styles.auditNums, { borderColor: colors.border }]}
                    >
                      <Text style={[styles.auditMetric, { color: colors.text }]}>
                        Exp: ₹{r.expectedRs}
                      </Text>
                      <Text style={[styles.auditMetric, { color: colors.green }]}>
                        Cash: ₹{r.cashTotalRs}
                      </Text>
                      <Text style={[styles.auditMetric, { color: colors.cyan }]}>
                        UPI: ₹{r.floorUpiRs}
                      </Text>
                      <Text style={[styles.auditMetric, { color: colors.amber }]}>
                        Cpn: ₹{r.couponsTotalRs}
                      </Text>
                      <Text style={[styles.auditMetric, { color: badgeColor }]}>
                        Var: {r.varianceRs >= 0 ? '+' : ''}₹{r.varianceRs}
                      </Text>
                    </View>
                    <View style={[styles.rowGap, { marginTop: 8 }]}>
                      <TouchableOpacity
                        style={[
                          styles.filterChip,
                          { backgroundColor: colors.card2, borderColor: colors.cyan },
                        ]}
                        onPress={() => {
                          setManDate(r.date);
                          setManFloor(r.floorId);
                          setManBreak(r.breakId);
                          setManStaff(r.staffId);
                          setManCash(String(r.cashTotalRs));
                          setManUpi(String(r.floorUpiRs));
                          setManSmartbox('');
                          setManCpn(String(r.couponsTotalRs));
                          setManExp(String(r.expectedRs));
                          setManualModalVisible(true);
                        }}
                      >
                        <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>
                          Edit / Overwrite
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.filterChip,
                          { backgroundColor: colors.card2, borderColor: colors.red },
                        ]}
                        onPress={() =>
                          Alert.alert(
                            'Delete Record?',
                            `${r.date} • ${getFloorNameEn(r.floorId)} • ${r.breakLabel}`,
                            [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: 'Delete',
                                style: 'destructive',
                                onPress: () => deleteBreakRecord(r.id),
                              },
                            ]
                          )
                        }
                      >
                        <Text style={{ color: colors.red, fontSize: 11, fontWeight: '800' }}>
                          Delete
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ==================== TAB 3: SUPPLY & TRANSFERS ==================== */}
        {tab === 'supply' && (
          <View>
            {/* Admin Opening Stock Setter (Before Break) */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Set Opening Stock Before Break (Syncs to Employee)
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 8 }}
                contentContainerStyle={{ gap: 6 }}
              >
                {floors.map((fl) => (
                  <TouchableOpacity
                    key={fl.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      adminOpenFloor === fl.id && {
                        backgroundColor: fl.color,
                        borderColor: fl.color,
                      },
                    ]}
                    onPress={() => {
                      setAdminOpenFloor(fl.id);
                      setAdminOpenStock(
                        getOrCreateDraftBreak(adminOpenBreak, fl.id).openingStock
                      );
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: adminOpenFloor === fl.id ? colors.bg : colors.text,
                      }}
                    >
                      {fl.shortLabel}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 10 }}
                contentContainerStyle={{ gap: 6 }}
              >
                {breakSlots.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      adminOpenBreak === b.id && {
                        backgroundColor: colors.cyan,
                        borderColor: colors.cyan,
                      },
                    ]}
                    onPress={() => {
                      setAdminOpenBreak(b.id);
                      setAdminOpenStock(
                        getOrCreateDraftBreak(b.id, adminOpenFloor).openingStock
                      );
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: adminOpenBreak === b.id ? colors.bg : colors.text,
                      }}
                    >
                      {b.labelEn}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {menuItems
                .filter((m) => m.isActive)
                .map((m) => {
                  const qty = adminOpenStock[m.id] ?? 0;
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.auditCard,
                        { backgroundColor: colors.card2, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>
                          {m.nameEn} (₹{m.price})
                        </Text>
                        <TextInput
                          keyboardType="numeric"
                          value={String(qty)}
                          onChangeText={(v) =>
                            setAdminOpenStock((p) => ({
                              ...p,
                              [m.id]: Math.max(0, parseInt(v || '0', 10) || 0),
                            }))
                          }
                          style={{
                            color: colors.amber,
                            fontWeight: '900',
                            fontSize: 18,
                            borderBottomWidth: 1,
                            borderColor: colors.border,
                            minWidth: 50,
                            textAlign: 'right',
                          }}
                        />
                      </View>
                      <View style={[styles.rowGap, { marginTop: 8 }]}>
                        {[-5, -1, 5, 10, 50].map((d) => (
                          <TouchableOpacity
                            key={d}
                            style={[
                              styles.filterChip,
                              {
                                flex: 1,
                                alignItems: 'center',
                                backgroundColor:
                                  d < 0
                                    ? 'rgba(239,68,68,0.18)'
                                    : 'rgba(34,197,94,0.18)',
                                borderColor: colors.border,
                              },
                            ]}
                            onPress={() =>
                              setAdminOpenStock((p) => ({
                                ...p,
                                [m.id]: Math.max(0, (p[m.id] ?? 0) + d),
                              }))
                            }
                          >
                            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>
                              {d > 0 ? `+${d}` : d}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  );
                })}

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.green }]}
                onPress={() => {
                  setFloorBreakTarget(adminOpenFloor, adminOpenBreak, adminOpenStock);
                  lockOpeningStock(adminOpenBreak, adminOpenFloor, adminOpenStock);
                  Object.entries(adminOpenStock).forEach(([itemId, q]) => {
                    if (q > 0) {
                      createHandoverLog({
                        breakId: adminOpenBreak,
                        floorId: adminOpenFloor,
                        itemId,
                        qtySent: q,
                      });
                    }
                  });
                  Alert.alert(
                    'Synced to Employee',
                    `Target & Opening stock locked for ${getFloorNameEn(adminOpenFloor)}.`
                  );
                }}
              >
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                  Set Target &amp; Push Opening Stock to Employee
                </Text>
              </TouchableOpacity>
            </View>

            {/* Cook & Procurement / Centralized Inventory + All Breaks History */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Cook Next-Break Requirement &amp; Central Inventory
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 8 }}
                contentContainerStyle={{ gap: 6 }}
              >
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                    cookBreakFilter === 'all' && {
                      backgroundColor: colors.cyan,
                      borderColor: colors.cyan,
                    },
                  ]}
                  onPress={() => setCookBreakFilter('all')}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: cookBreakFilter === 'all' ? colors.bg : colors.text,
                    }}
                  >
                    All Breaks
                  </Text>
                </TouchableOpacity>
                {breakSlots.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      cookBreakFilter === b.id && {
                        backgroundColor: colors.cyan,
                        borderColor: colors.cyan,
                      },
                    ]}
                    onPress={() => setCookBreakFilter(b.id)}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: cookBreakFilter === b.id ? colors.bg : colors.text,
                      }}
                    >
                      B{b.breakNumber}
                    </Text>
                  </TouchableOpacity>
                ))}
                {floors.map((fl) => (
                  <TouchableOpacity
                    key={fl.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      cookFloorFilter === fl.id && {
                        backgroundColor: colors.amber,
                        borderColor: colors.amber,
                      },
                    ]}
                    onPress={() =>
                      setCookFloorFilter((p) => (p === fl.id ? 'all' : fl.id))
                    }
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: cookFloorFilter === fl.id ? colors.bg : colors.text,
                      }}
                    >
                      {fl.shortLabel}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {menuItems.map((m) => {
                const inv = centralInventory.find((c) => c.itemId === m.id);
                const inStock = inv?.qtyInStock ?? 0;
                const minT = inv?.minThreshold ?? 25;
                const targetsForBreak = breakTargets.filter((t) => {
                  if (cookBreakFilter !== 'all' && t.breakId !== cookBreakFilter)
                    return false;
                  if (cookFloorFilter !== 'all' && t.floorId !== cookFloorFilter)
                    return false;
                  return true;
                });
                const targetSum = targetsForBreak.reduce(
                  (s, t) => s + (t.targetStock[m.id] ?? 0),
                  0
                );
                const carrySum = targetsForBreak.reduce(
                  (s, t) => s + (t.carryForwardStock[m.id] ?? 0),
                  0
                );
                const prebookSum = prebookings
                  .filter(
                    (p) =>
                      p.itemId === m.id &&
                      p.status !== 'delivered' &&
                      (cookBreakFilter === 'all' ||
                        p.breakId === cookBreakFilter) &&
                      (cookFloorFilter === 'all' ||
                        p.floorId === cookFloorFilter)
                  )
                  .reduce((s, p) => s + p.qty, 0);
                const netNeeded = Math.max(0, targetSum - carrySum) + prebookSum;
                const floorsToSupply = targetsForBreak
                  .filter((t) => (t.targetStock[m.id] ?? 0) > 0)
                  .map((t) => `${getFloorNameEn(t.floorId)} (${t.targetStock[m.id]})`)
                  .join(', ');
                const low = inStock < minT;

                return (
                  <View
                    key={m.id}
                    style={[styles.menuRow, { borderColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        {m.nameEn} • Stock: {inStock}{' '}
                        {low ? '(PURCHASE NEEDED)' : ''}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        Target: {targetSum} − Carry: {carrySum} + PreBook:{' '}
                        {prebookSum} ={' '}
                        <Text style={{ color: colors.amber, fontWeight: '900' }}>
                          Cook: {netNeeded}
                        </Text>
                      </Text>
                      {!!floorsToSupply && (
                        <Text style={{ color: colors.cyan, fontSize: 10, marginTop: 2 }}>
                          Floors: {floorsToSupply}
                        </Text>
                      )}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                      <TextInput
                        keyboardType="numeric"
                        placeholder="Cook"
                        placeholderTextColor={colors.muted}
                        value={cookManualQty[m.id] ?? ''}
                        onChangeText={(v) =>
                          setCookManualQty((p) => ({ ...p, [m.id]: v }))
                        }
                        style={{
                          width: 46,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.card2,
                          color: colors.text,
                          borderRadius: 6,
                          padding: 4,
                          fontSize: 11,
                          textAlign: 'center',
                          fontWeight: '800',
                        }}
                      />
                      <TouchableOpacity
                        style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                        onPress={() => adjustCentralInventory(m.id, -10)}
                      >
                        <Text style={{ color: colors.red, fontWeight: '900', fontSize: 11 }}>-10</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                        onPress={() => adjustCentralInventory(m.id, 10)}
                      >
                        <Text style={{ color: colors.green, fontWeight: '900', fontSize: 11 }}>+10</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}

              <Text style={[styles.cardTitle, { color: colors.amber, marginTop: 12 }]}>
                All Breaks Target &amp; Stock Given History
              </Text>
              {breakTargets.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  No break targets set yet.
                </Text>
              ) : (
                breakTargets.slice(0, 8).map((bt) => {
                  const totTarget = Object.values(bt.targetStock).reduce(
                    (s, v) => s + v,
                    0
                  );
                  const totCarry = Object.values(bt.carryForwardStock).reduce(
                    (s, v) => s + v,
                    0
                  );
                  return (
                    <Text
                      key={bt.id}
                      style={{ color: colors.text, fontSize: 11, marginTop: 4 }}
                    >
                      • {getFloorNameEn(bt.floorId)} • {bt.breakId}: Target{' '}
                      {totTarget} pcs (Carry: {totCarry})
                    </Text>
                  );
                })
              )}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                {hi ? 'सप्लाई एंट्री' : 'Log Vendor Supply Delivery'}
              </Text>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                  ]}
                  onPress={() => setDatePickerTarget('supply')}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                    Date: {supDate}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                  ]}
                  onPress={() => setSupTimePickerOpen(true)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                    Time: {supTime}
                  </Text>
                </TouchableOpacity>
                {(['paid', 'due'] as const).map((ps) => (
                  <TouchableOpacity
                    key={ps}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      supPayStatus === ps && {
                        backgroundColor: ps === 'due' ? colors.red : colors.green,
                        borderColor: ps === 'due' ? colors.red : colors.green,
                      },
                    ]}
                    onPress={() => setSupPayStatus(ps)}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '900',
                        color: supPayStatus === ps ? colors.bg : colors.text,
                      }}
                    >
                      {ps.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Dynamic Item Selector (auto-fills costPrice) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 10 }}
                contentContainerStyle={{ gap: 6 }}
              >
                {menuItems.map((m) => (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.card2, borderColor: colors.border },
                      supItemId === m.id && {
                        backgroundColor: colors.amber,
                        borderColor: colors.amber,
                      },
                    ]}
                    onPress={() => {
                      setSupItemId(m.id);
                      setSupRate(String(m.costPrice));
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: supItemId === m.id ? colors.bg : colors.text,
                      }}
                    >
                      {m.nameEn}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={[styles.rowGap, { marginTop: 10 }]}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      flex: 1.4,
                      backgroundColor: colors.card2,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Vendor Name"
                  placeholderTextColor={colors.muted}
                  value={supVendor}
                  onChangeText={setSupVendor}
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
                  placeholder="Vendor Mobile"
                  placeholderTextColor={colors.muted}
                  keyboardType="phone-pad"
                  value={supPhone}
                  onChangeText={setSupPhone}
                />
                {supPayStatus === 'due' && (
                  <TextInput
                    style={[
                      styles.input,
                      {
                        flex: 0.7,
                        backgroundColor: colors.card2,
                        borderColor: colors.red,
                        color: colors.text,
                      },
                    ]}
                    placeholder="Due Days"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={supDueDays}
                    onChangeText={setSupDueDays}
                  />
                )}
              </View>

              <View style={[styles.rowGap, { marginTop: 10 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLbl, { color: colors.muted }]}>
                    Qty (Pcs)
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
                    value={supQty}
                    onChangeText={setSupQty}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLbl, { color: colors.muted }]}>
                    Rate (₹/pc)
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
                    value={supRate}
                    onChangeText={setSupRate}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLbl, { color: colors.muted }]}>
                    Transport ₹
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
                    value={supTransport}
                    onChangeText={setSupTransport}
                  />
                </View>
              </View>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.cyan }]}
                onPress={() => {
                  addSupplyDelivery({
                    date: supDate,
                    batch: supBatch,
                    vendorName: supVendor.trim() || 'Vendor',
                    vendorPhone: supPhone.trim() || undefined,
                    itemId: supItemId,
                    qty: parseInt(supQty || '0', 10) || 0,
                    unitCostRs: parseFloat(supRate || '0') || 0,
                    transportCostRs: parseInt(supTransport || '0', 10) || 0,
                    paymentStatus: supPayStatus,
                    dueDays: parseInt(supDueDays || '0', 10) || 0,
                    deliveryTime: supTime,
                  });
                  Alert.alert('Saved', 'Supply delivery logged.');
                }}
              >
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                  + Log Supply Batch
                </Text>
              </TouchableOpacity>

              {supplies.slice(0, 6).map((s) => {
                const mItem = menuItems.find((m) => m.id === s.itemId);
                const costTotal = s.qty * s.unitCostRs + s.transportCostRs;
                const expSale = s.qty * (mItem?.price ?? s.unitCostRs);
                const isDue = s.paymentStatus === 'due';
                return (
                  <View
                    key={s.id}
                    style={[styles.menuRow, { borderColor: colors.border, flexDirection: 'column', gap: 4 }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', flex: 1 }}>
                        {s.date} {s.deliveryTime ?? ''} • {s.vendorName} ({s.qty} × {mItem?.nameEn ?? s.itemId})
                      </Text>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: isDue ? colors.red : colors.green }}>
                        {isDue ? `DUE (${s.dueDays ?? 0}d)` : 'PAID'}
                      </Text>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      Cost: ₹{costTotal} • Exp Sale: ₹{expSale} • Profit:{' '}
                      <Text style={{ color: colors.green, fontWeight: '900' }}>
                        ₹{expSale - costTotal}
                      </Text>
                    </Text>
                    {(!!s.vendorPhone || isDue) && (
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                        {!!s.vendorPhone && (
                          <>
                            <TouchableOpacity
                              style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                              onPress={() => Linking.openURL(`tel:${s.vendorPhone}`)}
                            >
                              <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '800' }}>Call</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                              onPress={() =>
                                Linking.openURL(
                                  `https://wa.me/91${s.vendorPhone!.replace(/\D/g, '')}?text=${encodeURIComponent(
                                    `Namaste ${s.vendorName}, canteen supply update for ₹${costTotal} (${s.date}).`
                                  )}`
                                )
                              }
                            >
                              <Text style={{ color: colors.green, fontSize: 10, fontWeight: '800' }}>WhatsApp</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                              onPress={() => Linking.openURL(`sms:${s.vendorPhone}`)}
                            >
                              <Text style={{ color: colors.amber, fontSize: 10, fontWeight: '800' }}>SMS</Text>
                            </TouchableOpacity>
                          </>
                        )}
                        {isDue && (
                          <TouchableOpacity
                            style={[styles.filterChip, { backgroundColor: colors.green, borderColor: colors.green }]}
                            onPress={() => markVendorSupplyPaid(s.id)}
                          >
                            <Text style={{ color: colors.bg, fontSize: 10, fontWeight: '900' }}>Mark Paid</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Student Pre-Bookings for Cook */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Student Pre-Bookings ({prebookings.length})
              </Text>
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
                  value={pbStudent}
                  onChangeText={setPbStudent}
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
                  placeholder="Phone"
                  placeholderTextColor={colors.muted}
                  keyboardType="phone-pad"
                  value={pbPhone}
                  onChangeText={setPbPhone}
                />
              </View>
              <View style={[styles.rowGap, { marginTop: 8 }]}>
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
                  placeholder="Batch"
                  placeholderTextColor={colors.muted}
                  value={pbBatch}
                  onChangeText={setPbBatch}
                />
                <TextInput
                  style={[
                    styles.input,
                    {
                      flex: 0.6,
                      backgroundColor: colors.card2,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Qty"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={pbQty}
                  onChangeText={setPbQty}
                />
                <TouchableOpacity
                  style={[
                    styles.primarySmall,
                    { backgroundColor: colors.cyan },
                  ]}
                  onPress={() => {
                    const q = Math.max(1, parseInt(pbQty || '1', 10) || 1);
                    const item =
                      menuItems.find((m) => m.id === supItemId) ?? menuItems[0];
                    if (!pbStudent.trim() || !item) return;
                    addPrebooking({
                      date: new Date().toISOString().slice(0, 10),
                      studentName: pbStudent.trim(),
                      studentPhone: pbPhone.trim(),
                      batch: pbBatch.trim() || 'General',
                      floorId: cookFloorFilter === 'all' ? 'floor3' : cookFloorFilter,
                      breakId: cookBreakFilter === 'all' ? adminOpenBreak : cookBreakFilter,
                      itemId: item.id,
                      itemName: item.nameEn,
                      qty: q,
                      amountRs: q * item.price,
                      paid: true,
                    });
                    setPbStudent('');
                    setPbPhone('');
                    setPbBatch('');
                  }}
                >
                  <Text style={[styles.primarySmallText, { color: colors.bg }]}>
                    + Pre-Book
                  </Text>
                </TouchableOpacity>
              </View>
              {prebookings.slice(0, 5).map((pb) => (
                <View
                  key={pb.id}
                  style={[styles.menuRow, { borderColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                      {pb.studentName} ({pb.batch}) • {pb.qty} × {pb.itemName}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 10 }}>
                      {getFloorNameEn(pb.floorId)} • {pb.breakId} • ₹{pb.amountRs}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      updatePrebookingStatus(
                        pb.id,
                        pb.status === 'pending'
                          ? 'prepared'
                          : pb.status === 'prepared'
                          ? 'delivered'
                          : 'delivered'
                      )
                    }
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '900',
                        color:
                          pb.status === 'delivered'
                            ? colors.green
                            : pb.status === 'prepared'
                            ? colors.cyan
                            : colors.amber,
                      }}
                    >
                      {pb.status.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Before-Break vs After-Break Per-Item Inventory & Out-of-Stock */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Before &amp; After Break Per-Item Inventory
              </Text>
              {menuItems.map((m) => {
                const openTotal = records.reduce(
                  (s, r) => s + (r.openingStock[m.id] ?? 0),
                  0
                );
                const soldTotal = records.reduce(
                  (s, r) => s + (r.soldStock[m.id] ?? 0),
                  0
                );
                const closeTotal = records.reduce(
                  (s, r) => s + (r.closingStock[m.id] ?? 0),
                  0
                );
                const outOfStock = !m.isActive || (openTotal > 0 && closeTotal === 0);
                return (
                  <View
                    key={m.id}
                    style={[styles.menuRow, { borderColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.menuText, { color: colors.text }]}>
                        {m.nameEn}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        Before: {openTotal} • Sold: {soldTotal} • After:{' '}
                        {closeTotal}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontWeight: '900',
                        fontSize: 11,
                        color: outOfStock ? colors.red : colors.green,
                      }}
                    >
                      {outOfStock ? 'OUT OF STOCK' : 'IN STOCK'}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Two-Way Handover Verification Log */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Two-Way Stock Handover Log ({handoverVerifications.length})
              </Text>
              {handoverVerifications.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Transfers logged above will appear here for staff confirmation.
                </Text>
              ) : (
                handoverVerifications.slice(0, 6).map((h) => (
                  <View
                    key={h.id}
                    style={[styles.menuRow, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
                      [{h.timestamp}] {h.qtySent} {h.itemId} →{' '}
                      {getFloorNameEn(h.floorId)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => verifyHandoverByEmployee(h.id)}
                    >
                      <Text
                        style={{
                          fontWeight: '900',
                          fontSize: 11,
                          color: h.employeeVerified
                            ? colors.green
                            : colors.amber,
                        }}
                      >
                        {h.employeeVerified ? 'VERIFIED' : 'TAP TO VERIFY'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            {/* Menu Toggle */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Menu Item Availability
              </Text>
              {menuItems.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.menuRow, { borderColor: colors.border }]}
                  onPress={() => toggleMenuItemActive(m.id)}
                >
                  <Text style={[styles.menuText, { color: colors.text }]}>
                    {m.nameEn} (₹{m.price} • Margin ₹{m.price - m.costPrice})
                  </Text>
                  <Text
                    style={{
                      color: m.isActive ? colors.green : colors.muted,
                      fontWeight: '900',
                    }}
                  >
                    {m.isActive ? 'ACTIVE' : 'OFF'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* ==================== TAB 4: COUPONS ==================== */}
        {tab === 'coupons' && (
          <View>
            <View style={styles.kpiGrid}>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  Cash Upfront
                </Text>
                <Text style={[styles.kpiVal, { color: colors.green }]}>
                  ₹{couponTotals.issuedCash}
                </Text>
              </View>
              <View
                style={[
                  styles.kpiCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.kpiLbl, { color: colors.muted }]}>
                  Pending Liability
                </Text>
                <Text style={[styles.kpiVal, { color: colors.amber }]}>
                  ₹{couponTotals.liability}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Custom Coupon Bundle Sale
              </Text>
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
                placeholder="Bundle Name (e.g. ₹100 Samosa Pass)"
                placeholderTextColor={colors.muted}
                value={cName}
                onChangeText={setCName}
              />
              <View style={styles.rowGap}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLbl, { color: colors.muted }]}>
                    Cash ₹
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
                    value={cCash}
                    onChangeText={setCCash}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLbl, { color: colors.muted }]}>
                    Face Value ₹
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
                    value={cVal}
                    onChangeText={setCVal}
                  />
                </View>
                <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: colors.green, marginTop: 0 },
                    ]}
                    onPress={() =>
                      addCouponBatch({
                        date: new Date().toISOString().slice(0, 10),
                        bundleName: cName.trim() || 'Bulk Coupon Bundle',
                        cashReceivedRs: parseInt(cCash || '0', 10) || 0,
                        faceValueIssuedRs: parseInt(cVal || '0', 10) || 0,
                        couponCount: 10,
                        cycleLabel: 'Cycle 1',
                        stage: 'sold',
                      })
                    }
                  >
                    <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                      + Log Sale
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <CouponValidatorSection />
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.cyan, marginBottom: 10 }]}
              onPress={() => setCouponPrintModalOpen(true)}
            >
              <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                🖨️ Open Zero-Waste Coupon Print (A4 / A5 / A3) &amp; Live Tracker
              </Text>
            </TouchableOpacity>
            <CouponPrintModal
              visible={couponPrintModalOpen}
              onClose={() => setCouponPrintModalOpen(false)}
            />
            <CouponPrintSection />

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                End-of-Day Anti-Fraud SOP Checklist
              </Text>
              {(
                [
                  {
                    key: 'couponsDestroyed',
                    label: 'Redeemed coupons torn/shredded daily (no recycling)',
                  },
                  {
                    key: 'cashBoxesEmptied',
                    label: 'Locked floor cash drop-boxes emptied in front of staff',
                  },
                  {
                    key: 'upiSubIdsVerified',
                    label: 'All floor UPI sub-merchant totals matched',
                  },
                ] as const
              ).map((item) => {
                const checked = checklist[item.key];
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={styles.checkRow}
                    onPress={() => updateChecklist({ [item.key]: !checked })}
                  >
                    <Ionicons
                      name={checked ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={checked ? colors.green : colors.muted}
                    />
                    <Text style={[styles.checkText, { color: colors.text }]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ==================== TAB 5: STUDENT DUES ==================== */}
        {tab === 'dues' && <StudentDuesSection />}

        {/* ==================== TAB 6: ANALYTICS ==================== */}
        {tab === 'analytics' && (() => {
          const todayIso = new Date().toISOString().slice(0, 10);
          const analyticsRecords = records.filter((r) => {
            if (floorFilter !== 'all' && r.floorId !== floorFilter) return false;
            if (breakFilter !== 'all' && r.breakId !== breakFilter) return false;
            if (analyticsPeriod === 'daily' && r.date !== todayIso) return false;
            if (analyticsPeriod === 'weekly') {
              const d = new Date();
              d.setDate(d.getDate() - 7);
              if (r.date < d.toISOString().slice(0, 10)) return false;
            }
            if (analyticsPeriod === 'monthly') {
              const d = new Date();
              d.setDate(d.getDate() - 30);
              if (r.date < d.toISOString().slice(0, 10)) return false;
            }
            if (analyticsFromDate && r.date < analyticsFromDate) return false;
            if (analyticsToDate && r.date > analyticsToDate) return false;
            return true;
          });
          const anTotal = analyticsRecords.reduce(
            (s, r) => s + r.actualTotalRs,
            0
          );
          const currentSlot = detectActiveBreakSlot();
          const anDemand = computeDemandRecommendations(analyticsRecords);

          return (
          <View>
            {/* Daily / Weekly / Monthly View Chips */}
            <View style={[styles.rowGap, { marginBottom: 8 }]}>
              {(['all', 'daily', 'weekly', 'monthly', 'yearly'] as const).map((per) => (
                <TouchableOpacity
                  key={per}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    analyticsPeriod === per && {
                      backgroundColor: colors.green,
                      borderColor: colors.green,
                    },
                  ]}
                  onPress={() => setAnalyticsPeriod(per)}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '900',
                      color: analyticsPeriod === per ? colors.bg : colors.text,
                    }}
                  >
                    {per.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
              contentContainerStyle={{ gap: 6 }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => setDatePickerTarget('anFrom')}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                  From: {analyticsFromDate || 'Any'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => setDatePickerTarget('anTo')}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.text }}>
                  To: {analyticsToDate || 'Any'}
                </Text>
              </TouchableOpacity>
              {(!!analyticsFromDate || !!analyticsToDate) && (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.red },
                  ]}
                  onPress={() => {
                    setAnalyticsFromDate('');
                    setAnalyticsToDate('');
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.red }}>
                    Clear
                  </Text>
                </TouchableOpacity>
              )}
              {floors.map((fl) => (
                <TouchableOpacity
                  key={fl.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    floorFilter === fl.id && {
                      backgroundColor: colors.cyan,
                      borderColor: colors.cyan,
                    },
                  ]}
                  onPress={() =>
                    setFloorFilter((p) => (p === fl.id ? 'all' : fl.id))
                  }
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: floorFilter === fl.id ? colors.bg : colors.text,
                    }}
                  >
                    {fl.shortLabel}
                  </Text>
                </TouchableOpacity>
              ))}
              {breakSlots.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card, borderColor: colors.border },
                    breakFilter === b.id && {
                      backgroundColor: colors.amber,
                      borderColor: colors.amber,
                    },
                  ]}
                  onPress={() =>
                    setBreakFilter((p) => (p === b.id ? 'all' : b.id))
                  }
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: breakFilter === b.id ? colors.bg : colors.text,
                    }}
                  >
                    B{b.breakNumber}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Break-by-Break Daily Bar Graph (Cash vs UPI + Previous Avg) */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Break-by-Break Cash vs UPI &amp; Avg ({analyticsRecords.length} breaks)
              </Text>
              {(() => {
                const breakTotals = breakSlots.map((b) => {
                  const bRecs = analyticsRecords.filter((r) => r.breakId === b.id);
                  const cash = bRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                  const upi = bRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                  const days = new Set(bRecs.map((r) => r.date)).size || 1;
                  const prevAvg = Math.round((cash + upi) / days);
                  return {
                    id: b.id,
                    label: `B${b.breakNumber}`,
                    cash,
                    upi,
                    prevAvg,
                  };
                });
                const maxVal = Math.max(
                  1,
                  ...breakTotals.map((x) => Math.max(x.cash + x.upi, x.prevAvg))
                );
                return (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-end',
                      justifyContent: 'space-between',
                      height: 150,
                      paddingTop: 14,
                    }}
                  >
                    {breakTotals.map((bt) => {
                      const hCash = Math.max(3, Math.round((bt.cash / maxVal) * 76));
                      const hUpi = Math.max(3, Math.round((bt.upi / maxVal) * 76));
                      const hAvg = Math.max(3, Math.round((bt.prevAvg / maxVal) * 76));
                      return (
                        <View
                          key={bt.id}
                          style={{ flex: 1, alignItems: 'center', gap: 2 }}
                        >
                          <Text style={{ fontSize: 8, color: colors.cyan, fontWeight: '800' }}>
                            U:{bt.upi}
                          </Text>
                          <Text style={{ fontSize: 8, color: colors.green, fontWeight: '800' }}>
                            C:{bt.cash}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                            <View style={{ alignItems: 'center' }}>
                              <View style={{ width: 10, height: hUpi, backgroundColor: colors.cyan, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
                              <View style={{ width: 10, height: hCash, backgroundColor: colors.green }} />
                            </View>
                            <View style={{ width: 6, height: hAvg, backgroundColor: colors.amber, borderRadius: 2 }} />
                          </View>
                          <Text style={{ fontSize: 11, color: colors.text, fontWeight: '900' }}>
                            {bt.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                );
              })()}
              <Text style={{ fontSize: 10, color: colors.muted, marginTop: 8, textAlign: 'center' }}>
                Cyan (U): UPI • Green (C): Cash • Amber: Daily Avg
              </Text>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Floor Revenue &amp; Collection Mix (₹{anTotal})
              </Text>
              {floors.map((fl) => {
                const flRecs = analyticsRecords.filter((r) => r.floorId === fl.id);
                const rev = flRecs.reduce((s, r) => s + r.actualTotalRs, 0);
                const pct = anTotal > 0 ? Math.round((rev / anTotal) * 100) : 0;
                return (
                  <View key={fl.id} style={{ marginBottom: 10 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        {fl.nameEn}
                      </Text>
                      <Text style={{ color: colors.cyan, fontWeight: '900', fontSize: 12 }}>
                        ₹{rev} ({pct}%)
                      </Text>
                    </View>
                    <View
                      style={{
                        height: 6,
                        backgroundColor: colors.card2,
                        borderRadius: 4,
                        marginTop: 4,
                      }}
                    >
                      <View
                        style={{
                          height: 6,
                          width: `${pct}%`,
                          backgroundColor: fl.color,
                          borderRadius: 4,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Item-Wise Sales &amp; Estimated Profit
              </Text>
              {menuItems.map((m) => {
                const qtySold = analyticsRecords.reduce(
                  (s, r) => s + (r.soldStock[m.id] ?? 0),
                  0
                );
                const rev = qtySold * m.price;
                const profit = qtySold * (m.price - m.costPrice);
                return (
                  <View
                    key={m.id}
                    style={[styles.recRow, { borderColor: colors.border }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        {m.nameEn} ({qtySold} sold)
                      </Text>
                      <Text style={{ color: colors.green, fontWeight: '900', fontSize: 12 }}>
                        Rev ₹{rev} • Profit ₹{profit}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Demand Forecast (Active: {currentSlot.labelEn})
              </Text>
              {anDemand.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Log breaks to generate floor-by-floor demand forecasts.
                </Text>
              ) : (
                anDemand.map((rec, idx) => (
                  <View
                    key={idx}
                    style={[styles.recRow, { borderColor: colors.border }]}
                  >
                    <Text style={[styles.recFloor, { color: colors.text }]}>
                      {getFloorNameEn(rec.floorId)} • {rec.breakId}
                    </Text>
                    <Text style={[styles.mutedText, { color: colors.muted }]}>
                      Avg Sold: {rec.avgSamosaSold} → Recommended:{' '}
                      <Text style={{ color: colors.green, fontWeight: '900' }}>
                        {rec.recommendedSamosaOpen} pcs
                      </Text>
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.cyan }]}>
                Staff Payroll &amp; Variance Scorecard
              </Text>
              <Text
                style={[
                  styles.mutedText,
                  { color: colors.muted, marginBottom: 10 },
                ]}
              >
                Monthly Payroll: ₹{totals.totalPayroll} ({totals.payrollPct}% of
                projected rev)
              </Text>
              {staffMembers
                .filter((m) => m.role !== 'manager')
                .map((m) => {
                  const stRecs = records.filter((r) => r.staffId === m.id);
                  const stVar = stRecs.reduce((s, r) => s + r.varianceRs, 0);
                  return (
                    <View
                      key={m.id}
                      style={[styles.recRow, { borderColor: colors.border }]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={[styles.recFloor, { color: colors.text }]}>
                          {m.nameEn} ({m.role})
                        </Text>
                        <Text
                          style={{
                            fontWeight: '900',
                            color: stVar < 0 ? colors.red : colors.green,
                          }}
                        >
                          {stVar >= 0 ? '+' : ''}₹{stVar}
                        </Text>
                      </View>
                      <Text style={[styles.mutedText, { color: colors.muted }]}>
                        Salary: ₹{m.monthlySalaryRs}/mo • Breaks: {stRecs.length}
                      </Text>
                    </View>
                  );
                })}
            </View>
          </View>
          );
        })()}

        {/* ==================== TAB 7: ADMIN SETTINGS ==================== */}
        {tab === 'settings' && <AdminSettingsTab />}
      </ScrollView>

      <DatePickerModal
        visible={datePickerTarget !== null}
        value={
          datePickerTarget === 'supply'
            ? supDate
            : datePickerTarget === 'anFrom'
            ? analyticsFromDate
            : datePickerTarget === 'anTo'
            ? analyticsToDate
            : datePickerTarget === 'manual'
            ? manDate
            : datePickerTarget === 'ffFrom'
            ? fastFeedFromDate
            : datePickerTarget === 'ffTo'
            ? fastFeedToDate
            : dateFilter
        }
        onSelect={(d) => {
          if (datePickerTarget === 'supply') setSupDate(d);
          else if (datePickerTarget === 'anFrom') setAnalyticsFromDate(d);
          else if (datePickerTarget === 'anTo') setAnalyticsToDate(d);
          else if (datePickerTarget === 'manual') setManDate(d);
          else if (datePickerTarget === 'ffFrom') setFastFeedFromDate(d);
          else if (datePickerTarget === 'ffTo') setFastFeedToDate(d);
          else setDateFilter(d);
        }}
        onClose={() => setDatePickerTarget(null)}
      />

      {/* Manual Break Collection Entry / Edit Modal */}
      <Modal visible={manualModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.cyan }]}>
              Manual Break Collection (Add / Overwrite)
            </Text>
            <TouchableOpacity
              style={[
                styles.filterChip,
                { backgroundColor: colors.card2, borderColor: colors.border, marginBottom: 8 },
              ]}
              onPress={() => setDatePickerTarget('manual')}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                Date: {manDate}
              </Text>
            </TouchableOpacity>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} contentContainerStyle={{ gap: 6 }}>
              {floors.map((fl) => (
                <TouchableOpacity
                  key={fl.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                    manFloor === fl.id && { backgroundColor: colors.cyan, borderColor: colors.cyan },
                  ]}
                  onPress={() => setManFloor(fl.id)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: manFloor === fl.id ? colors.bg : colors.text }}>
                    {fl.shortLabel}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} contentContainerStyle={{ gap: 6 }}>
              {breakSlots.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                    manBreak === b.id && { backgroundColor: colors.amber, borderColor: colors.amber },
                  ]}
                  onPress={() => setManBreak(b.id)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: manBreak === b.id ? colors.bg : colors.text }}>
                    {b.labelEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} contentContainerStyle={{ gap: 6 }}>
              {staffMembers.map((st) => (
                <TouchableOpacity
                  key={st.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.card2, borderColor: colors.border },
                    manStaff === st.id && { backgroundColor: colors.green, borderColor: colors.green },
                  ]}
                  onPress={() => setManStaff(st.id)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: manStaff === st.id ? colors.bg : colors.text }}>
                    {st.nameEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 10 }}>Cash (₹)</Text>
                <TextInput
                  keyboardType="numeric"
                  value={manCash}
                  onChangeText={setManCash}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                {(() => {
                  const prevManBreaksUpi = records
                    .filter(
                      (r) =>
                        r.date === manDate &&
                        r.floorId === manFloor &&
                        r.breakId !== manBreak
                    )
                    .reduce((s, r) => s + r.floorUpiRs, 0);
                  return (
                    <>
                      <Text style={{ color: colors.muted, fontSize: 10 }}>
                        Smartbox Total (Prev: ₹{prevManBreaksUpi})
                      </Text>
                      <TextInput
                        keyboardType="numeric"
                        value={manSmartbox}
                        placeholder={String(prevManBreaksUpi)}
                        placeholderTextColor={colors.muted}
                        onChangeText={(txt) => {
                          setManSmartbox(txt);
                          const tot = parseInt(txt || '0', 10) || 0;
                          setManUpi(String(Math.max(0, tot - prevManBreaksUpi)));
                        }}
                        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
                      />
                      <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '800', marginTop: 2 }}>
                        Break UPI: ₹{manUpi}
                      </Text>
                    </>
                  );
                })()}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 10 }}>Coupons (₹)</Text>
                <TextInput
                  keyboardType="numeric"
                  value={manCpn}
                  onChangeText={setManCpn}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 10 }}>Expected (₹)</Text>
                <TextInput
                  keyboardType="numeric"
                  value={manExp}
                  onChangeText={setManExp}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card2 }]}
                />
              </View>
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.green }]}
                onPress={() => {
                  adminSaveBreakCollection({
                    date: manDate,
                    breakId: manBreak,
                    floorId: manFloor,
                    staffId: manStaff,
                    cashTotalRs: parseInt(manCash || '0', 10) || 0,
                    floorUpiRs: parseInt(manUpi || '0', 10) || 0,
                    couponsTotalRs: parseInt(manCpn || '0', 10) || 0,
                    expectedRs: parseInt(manExp || '0', 10) || 0,
                  });
                  setManualModalVisible(false);
                }}
              >
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.card2 }]}
                onPress={() => setManualModalVisible(false)}
              >
                <Text style={[styles.primaryBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TimePickerModal
        visible={supTimePickerOpen}
        value={supTime}
        onSelect={setSupTime}
        onClose={() => setSupTimePickerOpen(false)}
      />

      {/* Fast Break Data Feed Table Modal (From-To Date + Break x Floor Table) */}
      <Modal visible={fastFeedVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                maxHeight: '90%',
                width: '96%',
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.cyan }]}>
              ⚡ Floor × Break Collection Table
            </Text>
            <View style={[styles.rowGap, { marginBottom: 8 }]}>
              <TouchableOpacity
                style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                onPress={() => setDatePickerTarget('ffFrom')}
              >
                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                  From: {fastFeedFromDate}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterChip, { backgroundColor: colors.card2, borderColor: colors.border }]}
                onPress={() => setDatePickerTarget('ffTo')}
              >
                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                  To: {fastFeedToDate}
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 420 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  {/* Table Header */}
                  <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 6, marginBottom: 6 }}>
                    <Text style={{ width: 70, color: colors.muted, fontSize: 11, fontWeight: '900' }}>
                      Break
                    </Text>
                    {floors.map((fl) => (
                      <Text key={fl.id} style={{ width: 116, color: colors.cyan, fontSize: 11, fontWeight: '900', textAlign: 'center' }}>
                        {fl.shortLabel}
                      </Text>
                    ))}
                  </View>
                  {/* Table Rows */}
                  {breakSlots.map((b) => (
                    <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 6 }}>
                      <Text style={{ width: 70, color: colors.amber, fontSize: 11, fontWeight: '900' }}>
                        B{b.breakNumber}
                      </Text>
                      {floors.map((fl) => {
                        const key = `${b.id}__${fl.id}`;
                        const cell = fastFeedGrid[key] ?? { cash: '', upi: '' };
                        const rangeRecs = records.filter(
                          (r) =>
                            r.breakId === b.id &&
                            r.floorId === fl.id &&
                            r.date >= fastFeedFromDate &&
                            r.date <= fastFeedToDate
                        );
                        const rangeCash = rangeRecs.reduce((s, r) => s + r.cashTotalRs, 0);
                        const rangeUpi = rangeRecs.reduce((s, r) => s + r.floorUpiRs, 0);
                        return (
                          <View key={fl.id} style={{ width: 116, paddingHorizontal: 4 }}>
                            <Text style={{ fontSize: 9, color: colors.muted, textAlign: 'center', marginBottom: 2 }}>
                              Σ C:{rangeCash} U:{rangeUpi}
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 4 }}>
                              <TextInput
                                keyboardType="numeric"
                                placeholder="C"
                                placeholderTextColor={colors.muted}
                                value={cell.cash}
                                onChangeText={(txt) =>
                                  setFastFeedGrid((p) => ({
                                    ...p,
                                    [key]: { ...cell, cash: txt },
                                  }))
                                }
                                style={[
                                  styles.input,
                                  {
                                    flex: 1,
                                    color: colors.green,
                                    borderColor: colors.border,
                                    backgroundColor: colors.card2,
                                    paddingVertical: 3,
                                    fontSize: 11,
                                    textAlign: 'center',
                                  },
                                ]}
                              />
                              <TextInput
                                keyboardType="numeric"
                                placeholder="U"
                                placeholderTextColor={colors.muted}
                                value={cell.upi}
                                onChangeText={(txt) =>
                                  setFastFeedGrid((p) => ({
                                    ...p,
                                    [key]: { ...cell, upi: txt },
                                  }))
                                }
                                style={[
                                  styles.input,
                                  {
                                    flex: 1,
                                    color: colors.cyan,
                                    borderColor: colors.border,
                                    backgroundColor: colors.card2,
                                    paddingVertical: 3,
                                    fontSize: 11,
                                    textAlign: 'center',
                                  },
                                ]}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </ScrollView>
            <View style={[styles.rowGap, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.green }]}
                onPress={() => {
                  const defaultStaff = staffMembers.find((s) => s.role !== 'manager')?.id ?? 'manager';
                  Object.entries(fastFeedGrid).forEach(([key, val]) => {
                    const cash = parseInt(val.cash || '0', 10) || 0;
                    const upi = parseInt(val.upi || '0', 10) || 0;
                    if (cash > 0 || upi > 0) {
                      const [breakId, floorId] = key.split('__');
                      adminSaveBreakCollection({
                        date: fastFeedToDate,
                        breakId,
                        floorId: floorId as FloorId,
                        staffId: defaultStaff,
                        cashTotalRs: cash,
                        floorUpiRs: upi,
                        couponsTotalRs: 0,
                        expectedRs: cash + upi,
                      });
                    }
                  });
                  setFastFeedVisible(false);
                }}
              >
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>Save ({fastFeedToDate})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.card2 }]}
                onPress={() => setFastFeedVisible(false)}
              >
                <Text style={[styles.primaryBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Building Switcher Modal */}
      <Modal visible={bldgModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.cyan }]}>
              Select Building
            </Text>
            {buildings.map((b) => (
              <TouchableOpacity
                key={b.id}
                style={[
                  styles.auditCard,
                  {
                    backgroundColor:
                      b.id === activeBuildingId ? colors.cyan : colors.card2,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => {
                  setActiveBuildingId(b.id);
                  setBldgModalVisible(false);
                }}
              >
                <Text
                  style={{
                    fontWeight: '900',
                    color: b.id === activeBuildingId ? colors.bg : colors.text,
                  }}
                >
                  {b.name} ({b.code})
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.card2 }]}
              onPress={() => setBldgModalVisible(false)}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Paytm / PhonePe UPI CSV Modal */}
      <Modal visible={upiModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.cyan }]}>
              Import Paytm / PhonePe Statement CSV
            </Text>
            <View style={[styles.rowGap, { marginBottom: 8 }]}>
              {floors.map((fl) => (
                <TouchableOpacity
                  key={fl.id}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor:
                        upiFallbackFloor === fl.id ? colors.cyan : colors.card2,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setUpiFallbackFloor(fl.id)}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: upiFallbackFloor === fl.id ? colors.bg : colors.text,
                    }}
                  >
                    {fl.shortLabel}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={[
                styles.input,
                {
                  minHeight: 80,
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              multiline
              placeholder="Paste Paytm/PhonePe CSV..."
              placeholderTextColor={colors.muted}
              value={upiCsvText}
              onChangeText={setUpiCsvText}
            />
            <View style={[styles.rowGap, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.card2, marginTop: 0 }]}
                onPress={() => setUpiModalVisible(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.green, marginTop: 0 }]}
                onPress={() => {
                  const count = importUpiStatementCsv(upiCsvText, upiFallbackFloor);
                  Alert.alert(
                    count > 0 ? 'UPI Imported' : 'No Valid Rows',
                    count > 0 ? `Bucketed ${count} UPI txns.` : 'Check CSV.'
                  );
                  if (count > 0) {
                    setUpiCsvText('');
                    setUpiModalVisible(false);
                  }
                }}
              >
                <Text style={{ color: colors.bg, fontWeight: '900' }}>Import</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CSV Ingest Modal */}
      <Modal visible={csvModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.cyan }]}>
              CSV Ingest (Break Records)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  minHeight: 80,
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              multiline
              placeholder="Paste CSV rows..."
              placeholderTextColor={colors.muted}
              value={csvImportText}
              onChangeText={setCsvImportText}
            />
            <View style={[styles.rowGap, { marginTop: 10 }]}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.card2, marginTop: 0 }]}
                onPress={() => setCsvModalVisible(false)}
              >
                <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.cyan, marginTop: 0 }]}
                onPress={() => {
                  const count = importCsvRecords(csvImportText);
                  Alert.alert(
                    count > 0 ? 'Imported' : 'No Valid Rows',
                    count > 0 ? `Imported ${count} rows.` : 'Check CSV.'
                  );
                  if (count > 0) {
                    setCsvImportText('');
                    setCsvModalVisible(false);
                  }
                }}
              >
                <Text style={{ color: colors.bg, fontWeight: '900' }}>Import</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  topTitle: { fontSize: 16, fontWeight: '900' },
  topSub: { fontSize: 11, marginTop: 2 },
  topActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  pillBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillText: { fontSize: 11, fontWeight: '800' },
  logoutBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(239,68,68,0.14)',
  },
  tabStrip: { maxHeight: 46, marginTop: 10 },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabText: { fontSize: 12, fontWeight: '800' },
  body: { flex: 1 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  kpiLbl: { fontSize: 11, fontWeight: '700' },
  kpiVal: { fontSize: 22, fontWeight: '900', marginTop: 4 },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 13, fontWeight: '900', marginBottom: 8 },
  mutedText: { fontSize: 12 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  alertMsg: { fontSize: 13, fontWeight: '800' },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  smallBtnText: { fontSize: 11, fontWeight: '900' },
  floorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  floorDot: { width: 12, height: 12, borderRadius: 6 },
  floorCardTitle: { fontSize: 14, fontWeight: '800' },
  floorAmt: { fontSize: 16, fontWeight: '900' },
  floorVar: { fontSize: 11, fontWeight: '800' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  primarySmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  primarySmallText: { fontSize: 12, fontWeight: '900' },
  dangerSmall: {
    backgroundColor: 'rgba(239,68,68,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  dangerSmallText: { fontSize: 12, fontWeight: '800' },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  filterText: { fontSize: 11, fontWeight: '800' },
  auditCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  auditHead: { fontSize: 13, fontWeight: '800' },
  statusPill: { fontSize: 11, fontWeight: '900' },
  auditNums: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  auditMetric: { fontSize: 11, fontWeight: '800' },
  inputLbl: { fontSize: 11, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 8, padding: 9, fontWeight: '800' },
  primaryBtn: {
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '900' },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  menuText: { fontSize: 13, fontWeight: '700' },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  checkText: { fontSize: 13, flex: 1 },
  recRow: { paddingVertical: 9, borderBottomWidth: 1 },
  recFloor: { fontSize: 13, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { borderRadius: 16, borderWidth: 1, padding: 18 },
});
