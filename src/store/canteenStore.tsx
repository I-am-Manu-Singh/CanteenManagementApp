import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  BREAK_SLOTS,
  emptyCoupons,
  emptyNotes,
  FLOORS,
  MENU_ITEMS,
  STAFF_MEMBERS,
} from '../data/canteenConfig';
import { supabase } from '../lib/supabase';
import { DARK_COLORS, LIGHT_COLORS, ThemePalette } from '../theme/colors';
import {
  BreakRecord,
  BreakSlot,
  BreakTargetConfig,
  BuildingConfig,
  CentralInventoryItem,
  CouponBatchSale,
  CouponCountMap,
  CouponValidationResult,
  DailyChecklist,
  FloorConfig,
  FloorId,
  LanguageMode,
  MenuItem,
  NotesMap,
  RedeemedCouponLog,
  RefillAlert,
  StaffMember,
  StockHandoverVerification,
  StockMap,
  StockTransfer,
  StudentDue,
  StudentPrebooking,
  SupplyDelivery,
  UpiTransaction,
  WastageEntry,
} from '../types/canteen';
import {
  computeBreakFinancials,
  getFloorNameHi,
  parseReconciliationCsv,
  parseUpiStatementCsv,
  validateCouponSerial,
} from '../utils/reconciliation';

const STORAGE_KEY = '@cw_kota_canteen_v2';
const SESSION_KEY = '@cw_kota_canteen_session_v1';

interface PersistedState {
  themeMode: 'dark' | 'light';
  activeCouponCycle: string;
  activeBuildingId: string;
  buildings: BuildingConfig[];
  handoverVerifications: StockHandoverVerification[];
  breakTargets: BreakTargetConfig[];
  centralInventory: CentralInventoryItem[];
  staffMembers: StaffMember[];
  floors: FloorConfig[];
  breakSlots: BreakSlot[];
  redeemedCouponLogs: RedeemedCouponLog[];
  studentDues: StudentDue[];
  prebookings: StudentPrebooking[];
  upiTransactions: UpiTransaction[];
  records: BreakRecord[];
  alerts: RefillAlert[];
  supplies: SupplyDelivery[];
  transfers: StockTransfer[];
  couponBatches: CouponBatchSale[];
  menuItems: MenuItem[];
  checklist: DailyChecklist;
  isOfflineSimulated: boolean;
}

interface CanteenContextValue {
  hydrated: boolean;
  cloudStatus: 'connected' | 'offline' | 'error';
  themeMode: 'dark' | 'light';
  colors: ThemePalette;
  toggleTheme: () => void;
  language: LanguageMode;
  setLanguage: (lang: LanguageMode) => void;
  currentUser: StaffMember | null;
  activeFloor: FloorId;
  setActiveFloor: (f: FloorId) => void;
  loginStaff: (staffId: string, floorId: FloorId, pin: string) => boolean;
  loginWithAdminCode: (code: string) => boolean;
  logout: () => void;

  buildings: BuildingConfig[];
  activeBuildingId: string;
  setActiveBuildingId: (id: string) => void;
  addBuilding: (name: string, code: string) => void;
  handoverVerifications: StockHandoverVerification[];
  breakTargets: BreakTargetConfig[];
  centralInventory: CentralInventoryItem[];
  createHandoverLog: (params: {
    breakId: string;
    floorId: FloorId;
    itemId: string;
    qtySent: number;
  }) => void;
  verifyHandoverByEmployee: (id: string) => void;
  setFloorBreakTarget: (
    floorId: FloorId,
    breakId: string,
    targetStock: StockMap
  ) => void;
  setCarryForwardStock: (
    floorId: FloorId,
    breakId: string,
    carryForwardStock: StockMap
  ) => void;
  adjustCentralInventory: (
    itemId: string,
    delta: number,
    minThreshold?: number
  ) => void;
  claimExcessAlert: (alertId: string, requestingFloor: FloorId) => void;

  staffMembers: StaffMember[];
  floors: FloorConfig[];
  breakSlots: BreakSlot[];
  activeCouponCycle: string;
  redeemedCouponLogs: RedeemedCouponLog[];
  studentDues: StudentDue[];
  prebookings: StudentPrebooking[];
  upiTransactions: UpiTransaction[];
  records: BreakRecord[];
  alerts: RefillAlert[];
  supplies: SupplyDelivery[];
  transfers: StockTransfer[];
  couponBatches: CouponBatchSale[];
  menuItems: MenuItem[];
  checklist: DailyChecklist;

  isOfflineSimulated: boolean;
  toggleOfflineMode: () => void;
  pendingSyncCount: number;
  syncAllPending: () => Promise<number>;
  refreshFromSupabase: () => Promise<boolean>;

  getOrCreateDraftBreak: (breakId: string, floorId: FloorId) => BreakRecord;
  lockOpeningStock: (
    breakId: string,
    floorId: FloorId,
    openingStock: StockMap
  ) => void;
  unlockOpeningWithManagerPin: (
    breakId: string,
    floorId: FloorId,
    pin: string
  ) => boolean;
  submitBreakClosing: (params: {
    breakId: string;
    floorId: FloorId;
    openingStock: StockMap;
    closingStock: StockMap;
    wastage: WastageEntry[];
    notesBreakdown: NotesMap;
    coinsRs: number;
    floorUpiRs: number;
    couponsRedeemed: CouponCountMap;
  }) => BreakRecord;
  sendRefillAlert: (
    floorId: FloorId,
    itemId: string,
    alertType?: 'low' | 'excess',
    qty?: number
  ) => void;

  updateAlertStatus: (alertId: string, status: RefillAlert['status']) => void;
  addSupplyDelivery: (delivery: Omit<SupplyDelivery, 'id'>) => void;
  markVendorSupplyPaid: (id: string) => void;
  addPrebooking: (pb: Omit<StudentPrebooking, 'id' | 'status'>) => void;
  updatePrebookingStatus: (
    id: string,
    status: StudentPrebooking['status']
  ) => void;
  recordStockTransfer: (
    transfer: Omit<StockTransfer, 'id' | 'timestamp'>
  ) => void;
  addCouponBatch: (batch: Omit<CouponBatchSale, 'id'>) => void;
  updateCouponBatchStage: (
    batchId: string,
    stage: NonNullable<CouponBatchSale['stage']>
  ) => void;
  toggleMenuItemActive: (itemId: string) => void;
  updateChecklist: (patch: Partial<DailyChecklist>) => void;
  updateManagerNote: (recordId: string, note: string) => void;
  adminSaveBreakCollection: (params: {
    date: string;
    breakId: string;
    floorId: FloorId;
    staffId: string;
    cashTotalRs: number;
    floorUpiRs: number;
    couponsTotalRs: number;
    expectedRs: number;
    managerNote?: string;
  }) => void;
  deleteBreakRecord: (id: string) => void;
  resetDemoDay: () => void;

  // Admin Settings & Customization
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => void;
  removeStaffMember: (id: string) => void;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  removeMenuItem: (id: string) => void;
  addBreakSlot: (slot: Omit<BreakSlot, 'id'>) => void;
  removeBreakSlot: (id: string) => void;
  setActiveCouponCycle: (cycle: string) => void;
  exportSettingsJson: () => string;
  restoreSettingsJson: (jsonText: string) => boolean;

  // Coupon Validator & CSV Ingest
  validateAndRedeemCoupon: (
    serial: number,
    floorId: FloorId,
    redeemIfValid?: boolean
  ) => CouponValidationResult;
  importCsvRecords: (csvText: string) => number;
  importUpiStatementCsv: (csvText: string, fallbackFloor: FloorId) => number;
  addStudentDue: (due: Omit<StudentDue, 'id' | 'status'>) => void;
  markStudentDuePaid: (id: string) => void;
  removeStudentDue: (id: string) => void;
}

const defaultChecklist = (): DailyChecklist => ({
  date: new Date().toISOString().slice(0, 10),
  couponsDestroyed: false,
  cashBoxesEmptied: false,
  upiSubIdsVerified: false,
});

function toDbBreakRecord(r: BreakRecord) {
  return {
    id: r.id,
    date: r.date,
    shift: r.shift,
    break_id: r.breakId,
    break_label: r.breakLabel,
    floor_id: r.floorId,
    staff_id: r.staffId,
    staff_name: r.staffName,
    opening_stock: r.openingStock,
    transfers_in: r.transfersIn,
    transfers_out: r.transfersOut,
    closing_stock: r.closingStock,
    wastage: r.wastage,
    sold_stock: r.soldStock,
    notes_breakdown: r.notesBreakdown,
    coins_rs: r.coinsRs,
    floor_upi_rs: r.floorUpiRs,
    coupons_redeemed: r.couponsRedeemed,
    expected_rs: r.expectedRs,
    cash_total_rs: r.cashTotalRs,
    coupons_total_rs: r.couponsTotalRs,
    actual_total_rs: r.actualTotalRs,
    variance_rs: r.varianceRs,
    wastage_value_rs: r.wastageValueRs,
    status: r.status,
    opening_locked: r.openingLocked,
    submitted_at: r.submittedAt ?? null,
    manager_note: r.managerNote ?? null,
  };
}

function fromDbBreakRecord(row: any): BreakRecord {
  return {
    id: row.id,
    date: row.date,
    shift: row.shift,
    breakId: row.break_id,
    breakLabel: row.break_label,
    floorId: row.floor_id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    openingStock: row.opening_stock ?? {},
    transfersIn: row.transfers_in ?? {},
    transfersOut: row.transfers_out ?? {},
    closingStock: row.closing_stock ?? {},
    wastage: row.wastage ?? [],
    soldStock: row.sold_stock ?? {},
    notesBreakdown: row.notes_breakdown ?? emptyNotes(),
    coinsRs: Number(row.coins_rs ?? 0),
    floorUpiRs: Number(row.floor_upi_rs ?? 0),
    couponsRedeemed: row.coupons_redeemed ?? emptyCoupons(),
    expectedRs: Number(row.expected_rs ?? 0),
    cashTotalRs: Number(row.cash_total_rs ?? 0),
    couponsTotalRs: Number(row.coupons_total_rs ?? 0),
    actualTotalRs: Number(row.actual_total_rs ?? 0),
    varianceRs: Number(row.variance_rs ?? 0),
    wastageValueRs: Number(row.wastage_value_rs ?? 0),
    status: row.status ?? 'OK',
    openingLocked: Boolean(row.opening_locked),
    submittedAt: row.submitted_at ?? undefined,
    syncStatus: 'synced',
    managerNote: row.manager_note ?? undefined,
  };
}

const CanteenContext = createContext<CanteenContextValue | null>(null);

export const CanteenProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hydrated, setHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<
    'connected' | 'offline' | 'error'
  >('offline');
  const [language, setLanguage] = useState<LanguageMode>('hi');
  const [currentUser, setCurrentUser] = useState<StaffMember | null>(null);
  const [activeFloor, setActiveFloor] = useState<FloorId>('floor3');

  const [state, setState] = useState<PersistedState>({
    themeMode: 'dark',
    activeCouponCycle: 'DEC 1-15',
    activeBuildingId: 'bldg_main',
    buildings: [{ id: 'bldg_main', name: 'CareerWill Kota Main', code: 'CW-MAIN' }],
    handoverVerifications: [],
    breakTargets: [],
    centralInventory: MENU_ITEMS.map((m) => ({
      itemId: m.id,
      qtyInStock: 0,
      minThreshold: 25,
    })),
    staffMembers: STAFF_MEMBERS,
    floors: FLOORS,
    breakSlots: BREAK_SLOTS,
    redeemedCouponLogs: [],
    studentDues: [],
    prebookings: [],
    upiTransactions: [],
    records: [],
    alerts: [],
    supplies: [],
    transfers: [],
    couponBatches: [],
    menuItems: MENU_ITEMS,
    checklist: defaultChecklist(),
    isOfflineSimulated: false,
  });

  const colors = useMemo(
    () => (state.themeMode === 'light' ? LIGHT_COLORS : DARK_COLORS),
    [state.themeMode]
  );

  const persist = useCallback(
    (updater: (prev: PersistedState) => PersistedState) => {
      setState((prev) => {
        const next = updater(prev);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  const toggleTheme = useCallback(() => {
    persist((prev) => {
      const nextTheme = prev.themeMode === 'dark' ? 'light' : 'dark';
      if (!prev.isOfflineSimulated) {
        supabase
          .from('app_settings')
          .upsert({
            id: 'default',
            theme_mode: nextTheme,
            active_coupon_cycle: prev.activeCouponCycle,
          })
          .then(() => {});
      }
      return { ...prev, themeMode: nextTheme };
    });
  }, [persist]);

  const refreshFromSupabase = useCallback(async (): Promise<boolean> => {
    if (state.isOfflineSimulated) {
      setCloudStatus('offline');
      return false;
    }
    try {
      const [
        recRes,
        alRes,
        supRes,
        trRes,
        cbRes,
        chkRes,
        staffRes,
        menuRes,
        breakRes,
        bldgRes,
        duesRes,
        redeemRes,
        hovRes,
        upiRes,
        setRes,
      ] = await Promise.all([
        supabase
          .from('break_records')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('refill_alerts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('supply_deliveries')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('stock_transfers')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('coupon_batches')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('daily_checklists')
          .select('*')
          .eq('date', new Date().toISOString().slice(0, 10))
          .maybeSingle(),
        supabase.from('staff_members').select('*'),
        supabase.from('menu_items').select('*'),
        supabase.from('break_slots').select('*'),
        supabase.from('buildings').select('*'),
        supabase
          .from('student_dues')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('redeemed_coupon_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('stock_handover_verifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('upi_transactions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('app_settings')
          .select('*')
          .eq('id', 'default')
          .maybeSingle(),
      ]);

      if (recRes.error) {
        setCloudStatus('error');
        return false;
      }

      setCloudStatus('connected');
      persist((prev) => ({
        ...prev,
        records: recRes.data?.length
          ? recRes.data.map(fromDbBreakRecord)
          : prev.records,
        alerts: alRes.data?.length
          ? alRes.data.map((a: any) => ({
              id: a.id,
              timestamp: a.timestamp,
              floorId: a.floor_id,
              staffId: a.staff_id,
              staffName: a.staff_name,
              itemId: a.item_id,
              messageHi: a.message_hi,
              status: a.status,
            }))
          : prev.alerts,
        supplies: supRes.data?.length
          ? supRes.data.map((s: any) => ({
              id: s.id,
              date: s.date,
              batch: s.batch,
              vendorName: s.vendor_name,
              vendorPhone: s.vendor_phone ?? undefined,
              itemId: s.item_id,
              qty: Number(s.qty),
              unitCostRs: Number(s.unit_cost_rs),
              transportCostRs: Number(s.transport_cost_rs),
              paymentStatus: s.payment_status ?? 'paid',
              dueDays: Number(s.due_days ?? 0),
              deliveryTime: s.delivery_time ?? undefined,
              billPhotoUri: s.bill_photo_uri ?? undefined,
              notes: s.notes ?? undefined,
            }))
          : prev.supplies,
        transfers: trRes.data?.length
          ? trRes.data.map((t: any) => ({
              id: t.id,
              timestamp: t.timestamp,
              date: t.date,
              breakId: t.break_id,
              fromFloor: t.from_floor,
              toFloor: t.to_floor,
              itemId: t.item_id,
              qty: Number(t.qty),
              runnerName: t.runner_name,
            }))
          : prev.transfers,
        couponBatches: cbRes.data?.length
          ? cbRes.data.map((c: any) => ({
              id: c.id,
              date: c.date,
              bundleName: c.bundle_name,
              couponType: c.coupon_type ?? undefined,
              serialStart: c.serial_start ?? undefined,
              serialEnd: c.serial_end ?? undefined,
              studentName: c.student_name ?? undefined,
              studentPhone: c.student_phone ?? undefined,
              validFrom: c.valid_from ?? undefined,
              validTo: c.valid_to ?? undefined,
              buildingId: c.building_id ?? undefined,
              cashReceivedRs: Number(c.cash_received_rs),
              faceValueIssuedRs: Number(c.face_value_issued_rs),
              couponCount: Number(c.coupon_count),
              cycleLabel: c.cycle_label,
              stage: c.stage ?? 'sold',
            }))
          : prev.couponBatches,
        staffMembers: staffRes.data?.length
          ? staffRes.data.map((s: any) => ({
              id: s.id,
              nameHi: s.name_hi,
              nameEn: s.name_en,
              avatarEmoji: s.avatar_emoji || 'person',
              defaultFloor: s.default_floor,
              pin: s.pin,
              role: s.role,
              monthlySalaryRs: Number(s.monthly_salary_rs),
            }))
          : prev.staffMembers,
        menuItems: menuRes.data?.length
          ? menuRes.data.map((m: any) => ({
              id: m.id,
              nameHi: m.name_hi,
              nameEn: m.name_en,
              price: Number(m.price),
              costPrice: Number(m.cost_price),
              emoji: m.emoji,
              category: m.category,
              prePackRecommended: Boolean(m.pre_pack_recommended),
              isActive: Boolean(m.is_active),
            }))
          : prev.menuItems,
        breakSlots: breakRes.data?.length
          ? breakRes.data.map((b: any) => ({
              id: b.id,
              shift: b.shift,
              breakNumber: Number(b.break_number),
              labelHi: b.label_hi,
              labelEn: b.label_en,
              startTime: b.start_time,
              endTime: b.end_time,
              startMinutes: Number(b.start_minutes),
              endMinutes: Number(b.end_minutes),
              activeFloors: b.active_floors ?? [],
              staggerNoteHi: b.stagger_note_hi ?? undefined,
              staggerNoteEn: b.stagger_note_en ?? undefined,
            }))
          : prev.breakSlots,
        buildings: bldgRes.data?.length
          ? bldgRes.data.map((b: any) => ({
              id: b.id,
              name: b.name,
              code: b.code,
            }))
          : prev.buildings,
        studentDues: duesRes.data?.length
          ? duesRes.data.map((d: any) => ({
              id: d.id,
              studentName: d.student_name,
              mobile: d.mobile,
              batch: d.batch,
              floorId: d.floor_id,
              date: d.date,
              amountRs: Number(d.amount_rs),
              status: d.status,
              notes: d.notes ?? undefined,
            }))
          : prev.studentDues,
        redeemedCouponLogs: redeemRes.data?.length
          ? redeemRes.data.map((r: any) => ({
              serial: Number(r.serial),
              couponType: r.coupon_type,
              floorId: r.floor_id,
              staffName: r.staff_name,
              redeemedAt: r.redeemed_at,
              date: r.date,
            }))
          : prev.redeemedCouponLogs,
        handoverVerifications: hovRes.data?.length
          ? hovRes.data.map((h: any) => ({
              id: h.id,
              timestamp: h.timestamp,
              date: h.date,
              breakId: h.break_id,
              floorId: h.floor_id,
              itemId: h.item_id,
              qtySent: Number(h.qty_sent),
              managerVerified: Boolean(h.manager_verified),
              employeeVerified: Boolean(h.employee_verified),
              employeeName: h.employee_name ?? undefined,
            }))
          : prev.handoverVerifications,
        upiTransactions: upiRes.data?.length
          ? upiRes.data.map((u: any) => ({
              id: u.id,
              date: u.date,
              time: u.time,
              amountRs: Number(u.amount_rs),
              provider: u.provider,
              merchantSubId: u.merchant_sub_id,
              floorId: u.floor_id,
              breakId: u.break_id,
              utr: u.utr ?? undefined,
            }))
          : prev.upiTransactions,
        themeMode: (setRes.data?.theme_mode as any) ?? prev.themeMode,
        activeCouponCycle:
          setRes.data?.active_coupon_cycle ?? prev.activeCouponCycle,
        checklist: chkRes.data
          ? {
              date: chkRes.data.date,
              couponsDestroyed: Boolean(chkRes.data.coupons_destroyed),
              cashBoxesEmptied: Boolean(chkRes.data.cash_boxes_emptied),
              upiSubIdsVerified: Boolean(chkRes.data.upi_sub_ids_verified),
            }
          : prev.checklist,
      }));
      return true;
    } catch {
      setCloudStatus('offline');
      return false;
    }
  }, [state.isOfflineSimulated, persist]);

  useEffect(() => {
    (async () => {
      try {
        const [raw, sessionRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(SESSION_KEY),
        ]);
        if (sessionRaw) {
          const sess = JSON.parse(sessionRaw) as {
            user?: StaffMember;
            floor?: FloorId;
          };
          if (sess.user) setCurrentUser(sess.user);
          if (sess.floor) setActiveFloor(sess.floor);
        }
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            records: parsed.records?.length ? parsed.records : [],
            menuItems: parsed.menuItems?.length ? parsed.menuItems : MENU_ITEMS,
            checklist: parsed.checklist ?? defaultChecklist(),
          }));
        }
      } catch {
        // ignore
      } finally {
        setHydrated(true);
      }
      refreshFromSupabase();
    })();
  }, []);

  const loginStaff = useCallback(
    (staffId: string, floorId: FloorId, pin: string): boolean => {
      const member = state.staffMembers.find((s) => s.id === staffId);
      if (!member || member.pin !== pin) return false;
      setCurrentUser(member);
      setActiveFloor(floorId);
      setLanguage(member.role === 'manager' ? 'en' : 'hi');
      AsyncStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ user: member, floor: floorId })
      ).catch(() => {});
      return true;
    },
    [state.staffMembers]
  );

  const loginWithAdminCode = useCallback(
    (code: string): boolean => {
      if (code !== '23646') return false;
      const manager =
        state.staffMembers.find((s) => s.role === 'manager') ??
        STAFF_MEMBERS.find((s) => s.role === 'manager')!;
      setCurrentUser(manager);
      setLanguage('en');
      AsyncStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ user: manager, floor: activeFloor })
      ).catch(() => {});
      return true;
    },
    [state.staffMembers, activeFloor]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
  }, []);

  const getOrCreateDraftBreak = useCallback(
    (breakId: string, floorId: FloorId): BreakRecord => {
      const today = new Date().toISOString().slice(0, 10);
      const id = `${today}_${breakId}_${floorId}`;
      const existing = state.records.find((r) => r.id === id);
      if (existing) return existing;

      const slot = BREAK_SLOTS.find((b) => b.id === breakId) ?? BREAK_SLOTS[0];
      return {
        id,
        date: today,
        shift: slot.shift,
        breakId: slot.id,
        breakLabel: slot.labelHi,
        floorId,
        staffId: currentUser?.id ?? 'staff_a',
        staffName: currentUser?.nameHi ?? 'स्टाफ',
        openingStock: {},
        transfersIn: {},
        transfersOut: {},
        closingStock: {},
        wastage: [],
        soldStock: {},
        notesBreakdown: emptyNotes(),
        coinsRs: 0,
        floorUpiRs: 0,
        couponsRedeemed: emptyCoupons(),
        expectedRs: 0,
        cashTotalRs: 0,
        couponsTotalRs: 0,
        actualTotalRs: 0,
        varianceRs: 0,
        wastageValueRs: 0,
        status: 'OK',
        openingLocked: false,
        syncStatus: state.isOfflineSimulated ? 'pending' : 'synced',
      };
    },
    [state.records, state.isOfflineSimulated, currentUser]
  );

  const pushRecordToSupabase = useCallback(
    async (record: BreakRecord) => {
      if (state.isOfflineSimulated) return;
      try {
        const { error } = await supabase
          .from('break_records')
          .upsert(toDbBreakRecord(record), { onConflict: 'id' });
        if (error) {
          console.warn('Supabase break_records upsert error:', error.message);
          setCloudStatus('error');
          return;
        }
        setCloudStatus('connected');
        persist((prev) => ({
          ...prev,
          records: prev.records.map((r) =>
            r.id === record.id ? { ...r, syncStatus: 'synced' } : r
          ),
        }));
      } catch {
        setCloudStatus('offline');
      }
    },
    [state.isOfflineSimulated, persist]
  );

  const lockOpeningStock = useCallback(
    (breakId: string, floorId: FloorId, openingStock: StockMap) => {
      const draft = getOrCreateDraftBreak(breakId, floorId);
      const updated: BreakRecord = {
        ...draft,
        openingStock,
        openingLocked: true,
        syncStatus: 'pending',
      };
      persist((prev) => {
        const idx = prev.records.findIndex((r) => r.id === updated.id);
        const nextRecords = [...prev.records];
        if (idx >= 0) nextRecords[idx] = updated;
        else nextRecords.unshift(updated);
        return { ...prev, records: nextRecords };
      });
      pushRecordToSupabase(updated);
    },
    [getOrCreateDraftBreak, persist, pushRecordToSupabase]
  );

  const unlockOpeningWithManagerPin = useCallback(
    (breakId: string, floorId: FloorId, pin: string): boolean => {
      const manager = STAFF_MEMBERS.find((s) => s.role === 'manager');
      if (!manager || manager.pin !== pin) return false;
      const today = new Date().toISOString().slice(0, 10);
      const id = `${today}_${breakId}_${floorId}`;
      persist((prev) => ({
        ...prev,
        records: prev.records.map((r) =>
          r.id === id ? { ...r, openingLocked: false } : r
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('break_records')
          .update({ opening_locked: false })
          .eq('id', id)
          .then(() => {});
      }
      return true;
    },
    [persist, state.isOfflineSimulated]
  );

  const submitBreakClosing = useCallback(
    (params: {
      breakId: string;
      floorId: FloorId;
      openingStock: StockMap;
      closingStock: StockMap;
      wastage: WastageEntry[];
      notesBreakdown: NotesMap;
      coinsRs: number;
      floorUpiRs: number;
      couponsRedeemed: CouponCountMap;
    }): BreakRecord => {
      const draft = getOrCreateDraftBreak(params.breakId, params.floorId);
      const fin = computeBreakFinancials({
        openingStock: params.openingStock,
        transfersIn: draft.transfersIn,
        transfersOut: draft.transfersOut,
        closingStock: params.closingStock,
        wastage: params.wastage,
        notesBreakdown: params.notesBreakdown,
        coinsRs: params.coinsRs,
        floorUpiRs: params.floorUpiRs,
        couponsRedeemed: params.couponsRedeemed,
        items: state.menuItems,
      });

      const slot =
        state.breakSlots.find((b) => b.id === params.breakId) ??
        BREAK_SLOTS.find((b) => b.id === params.breakId) ??
        BREAK_SLOTS[0];
      const record: BreakRecord = {
        ...draft,
        breakId: slot.id,
        breakLabel: slot.labelHi,
        floorId: params.floorId,
        openingStock: params.openingStock,
        closingStock: params.closingStock,
        wastage: params.wastage,
        soldStock: fin.soldStock,
        notesBreakdown: params.notesBreakdown,
        coinsRs: params.coinsRs,
        floorUpiRs: params.floorUpiRs,
        couponsRedeemed: params.couponsRedeemed,
        expectedRs: fin.expectedRs,
        cashTotalRs: fin.cashTotalRs,
        couponsTotalRs: fin.couponsTotalRs,
        actualTotalRs: fin.actualTotalRs,
        varianceRs: fin.varianceRs,
        wastageValueRs: fin.wastageValueRs,
        status: fin.status,
        openingLocked: true,
        submittedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        syncStatus: 'pending',
      };

      persist((prev) => {
        const idx = prev.records.findIndex((r) => r.id === record.id);
        const nextRecords = [...prev.records];
        if (idx >= 0) nextRecords[idx] = record;
        else nextRecords.unshift(record);
        return { ...prev, records: nextRecords };
      });
      pushRecordToSupabase(record);
      return record;
    },
    [getOrCreateDraftBreak, state.menuItems, persist, pushRecordToSupabase]
  );

  const sendRefillAlert = useCallback(
    (
      floorId: FloorId,
      itemId: string,
      alertType: 'low' | 'excess' = 'low',
      qty = 0
    ) => {
      const item = state.menuItems.find((i) => i.id === itemId);
      const floorHi = getFloorNameHi(floorId);
      const msg =
        alertType === 'excess'
          ? `${floorHi} पर ${qty || 'अतिरिक्त'} ${item?.nameHi ?? itemId} बचा है — ज़रूरत वाले फ़्लोर ले सकते हैं!`
          : `${floorHi} पर ${item?.nameHi ?? itemId} खत्म हो रहा है — बेसमेंट से सप्लाई भेजें!`;
      const alert: RefillAlert = {
        id: `al_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        floorId,
        staffId: currentUser?.id ?? 'staff_a',
        staffName: currentUser?.nameHi ?? 'स्टाफ',
        itemId,
        alertType,
        qty,
        messageHi: msg,
        status: 'open',
      };
      persist((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('refill_alerts')
          .insert({
            id: alert.id,
            timestamp: alert.timestamp,
            floor_id: alert.floorId,
            staff_id: alert.staffId,
            staff_name: alert.staffName,
            item_id: alert.itemId,
            alert_type: alertType,
            qty,
            message_hi: alert.messageHi,
            status: alert.status,
          })
          .then(() => {});
      }
    },
    [state.menuItems, state.isOfflineSimulated, currentUser, persist]
  );

  const claimExcessAlert = useCallback(
    (alertId: string, requestingFloor: FloorId) => {
      const alert = state.alerts.find((a) => a.id === alertId);
      if (!alert) return;
      persist((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          a.id === alertId
            ? { ...a, status: 'dispatched', claimedByFloor: requestingFloor }
            : a
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('refill_alerts')
          .update({ status: 'dispatched', claimed_by_floor: requestingFloor })
          .eq('id', alertId)
          .then(() => {});
      }
    },
    [state.alerts, state.isOfflineSimulated, persist]
  );

  const setFloorBreakTarget = useCallback(
    (floorId: FloorId, breakId: string, targetStock: StockMap) => {
      const id = `${floorId}_${breakId}`;
      persist((prev) => {
        const existing = prev.breakTargets.find((t) => t.id === id);
        const next: BreakTargetConfig = {
          id,
          floorId,
          breakId,
          targetStock,
          carryForwardStock: existing?.carryForwardStock ?? {},
        };
        const rest = prev.breakTargets.filter((t) => t.id !== id);
        if (!prev.isOfflineSimulated) {
          supabase
            .from('break_targets')
            .upsert({
              id,
              floor_id: floorId,
              break_id: breakId,
              target_stock: targetStock,
              carry_forward_stock: next.carryForwardStock,
            })
            .then(() => {});
        }
        return { ...prev, breakTargets: [next, ...rest] };
      });
    },
    [persist]
  );

  const setCarryForwardStock = useCallback(
    (floorId: FloorId, breakId: string, carryForwardStock: StockMap) => {
      const id = `${floorId}_${breakId}`;
      persist((prev) => {
        const existing = prev.breakTargets.find((t) => t.id === id);
        const next: BreakTargetConfig = {
          id,
          floorId,
          breakId,
          targetStock: existing?.targetStock ?? {},
          carryForwardStock,
        };
        const rest = prev.breakTargets.filter((t) => t.id !== id);
        if (!prev.isOfflineSimulated) {
          supabase
            .from('break_targets')
            .upsert({
              id,
              floor_id: floorId,
              break_id: breakId,
              target_stock: next.targetStock,
              carry_forward_stock: carryForwardStock,
            })
            .then(() => {});
        }
        return { ...prev, breakTargets: [next, ...rest] };
      });
    },
    [persist]
  );

  const adjustCentralInventory = useCallback(
    (itemId: string, delta: number, minThreshold?: number) => {
      persist((prev) => {
        const existing = prev.centralInventory.find((c) => c.itemId === itemId);
        const nextQty = Math.max(0, (existing?.qtyInStock ?? 0) + delta);
        const nextThresh = minThreshold ?? existing?.minThreshold ?? 25;
        const nextItem: CentralInventoryItem = {
          itemId,
          qtyInStock: nextQty,
          minThreshold: nextThresh,
        };
        const rest = prev.centralInventory.filter((c) => c.itemId !== itemId);
        if (!prev.isOfflineSimulated) {
          supabase
            .from('central_inventory')
            .upsert({
              item_id: itemId,
              qty_in_stock: nextQty,
              min_threshold: nextThresh,
            })
            .then(() => {});
        }
        return { ...prev, centralInventory: [nextItem, ...rest] };
      });
    },
    [persist]
  );

  const updateAlertStatus = useCallback(
    (alertId: string, status: RefillAlert['status']) => {
      persist((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          a.id === alertId ? { ...a, status } : a
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('refill_alerts')
          .update({ status })
          .eq('id', alertId)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const addSupplyDelivery = useCallback(
    (delivery: Omit<SupplyDelivery, 'id'>) => {
      const item: SupplyDelivery = { ...delivery, id: `sup_${Date.now()}` };
      persist((prev) => ({ ...prev, supplies: [item, ...prev.supplies] }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('supply_deliveries')
          .insert({
            id: item.id,
            date: item.date,
            batch: item.batch,
            vendor_name: item.vendorName,
            vendor_phone: item.vendorPhone ?? null,
            item_id: item.itemId,
            qty: item.qty,
            unit_cost_rs: item.unitCostRs,
            transport_cost_rs: item.transportCostRs,
            payment_status: item.paymentStatus ?? 'paid',
            due_days: item.dueDays ?? 0,
            delivery_time: item.deliveryTime ?? null,
            bill_photo_uri: item.billPhotoUri ?? null,
            notes: item.notes ?? null,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const markVendorSupplyPaid = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        supplies: prev.supplies.map((s) =>
          s.id === id ? { ...s, paymentStatus: 'paid', dueDays: 0 } : s
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('supply_deliveries')
          .update({ payment_status: 'paid', due_days: 0 })
          .eq('id', id)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const addPrebooking = useCallback(
    (pb: Omit<StudentPrebooking, 'id' | 'status'>) => {
      const item: StudentPrebooking = {
        ...pb,
        id: `pb_${Date.now()}`,
        status: 'pending',
      };
      persist((prev) => ({ ...prev, prebookings: [item, ...prev.prebookings] }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('student_prebookings')
          .insert({
            id: item.id,
            date: item.date,
            student_name: item.studentName,
            student_phone: item.studentPhone,
            batch: item.batch,
            floor_id: item.floorId,
            break_id: item.breakId,
            item_id: item.itemId,
            item_name: item.itemName,
            qty: item.qty,
            amount_rs: item.amountRs,
            paid: item.paid,
            status: item.status,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const updatePrebookingStatus = useCallback(
    (id: string, status: StudentPrebooking['status']) => {
      persist((prev) => ({
        ...prev,
        prebookings: prev.prebookings.map((p) =>
          p.id === id ? { ...p, status } : p
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('student_prebookings')
          .update({ status })
          .eq('id', id)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const recordStockTransfer = useCallback(
    (transfer: Omit<StockTransfer, 'id' | 'timestamp'>) => {
      const newTransfer: StockTransfer = {
        ...transfer,
        id: `tr_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      persist((prev) => {
        const toId = `${transfer.date}_${transfer.breakId}_${transfer.toFloor}`;
        const fromId = `${transfer.date}_${transfer.breakId}_${transfer.fromFloor}`;
        const nextRecords = prev.records.map((r) => {
          if (r.id === toId) {
            return {
              ...r,
              transfersIn: {
                ...r.transfersIn,
                [transfer.itemId]:
                  (r.transfersIn[transfer.itemId] ?? 0) + transfer.qty,
              },
            };
          }
          if (r.id === fromId) {
            return {
              ...r,
              transfersOut: {
                ...r.transfersOut,
                [transfer.itemId]:
                  (r.transfersOut[transfer.itemId] ?? 0) + transfer.qty,
              },
            };
          }
          return r;
        });

        return {
          ...prev,
          transfers: [newTransfer, ...prev.transfers],
          records: nextRecords,
        };
      });

      if (!state.isOfflineSimulated) {
        supabase
          .from('stock_transfers')
          .insert({
            id: newTransfer.id,
            timestamp: newTransfer.timestamp,
            date: newTransfer.date,
            break_id: newTransfer.breakId,
            from_floor: newTransfer.fromFloor,
            to_floor: newTransfer.toFloor,
            item_id: newTransfer.itemId,
            qty: newTransfer.qty,
            runner_name: newTransfer.runnerName,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const addCouponBatch = useCallback(
    (batch: Omit<CouponBatchSale, 'id'>) => {
      const item: CouponBatchSale = {
        ...batch,
        id: `cb_${Date.now()}`,
        stage: batch.stage ?? 'sold',
      };
      persist((prev) => ({
        ...prev,
        couponBatches: [item, ...prev.couponBatches],
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('coupon_batches')
          .insert({
            id: item.id,
            date: item.date,
            bundle_name: item.bundleName,
            coupon_type: item.couponType ?? 'samosa_yellow_12',
            serial_start: item.serialStart ?? null,
            serial_end: item.serialEnd ?? null,
            cash_received_rs: item.cashReceivedRs,
            face_value_issued_rs: item.faceValueIssuedRs,
            coupon_count: item.couponCount,
            cycle_label: item.cycleLabel,
            stage: item.stage ?? 'sold',
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const updateCouponBatchStage = useCallback(
    (batchId: string, stage: NonNullable<CouponBatchSale['stage']>) => {
      persist((prev) => ({
        ...prev,
        couponBatches: prev.couponBatches.map((b) =>
          b.id === batchId ? { ...b, stage } : b
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('coupon_batches')
          .update({ stage })
          .eq('id', batchId)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const toggleMenuItemActive = useCallback(
    (itemId: string) => {
      persist((prev) => {
        const nextItems = prev.menuItems.map((m) =>
          m.id === itemId ? { ...m, isActive: !m.isActive } : m
        );
        const changed = nextItems.find((m) => m.id === itemId);
        if (changed && !prev.isOfflineSimulated) {
          supabase
            .from('menu_items')
            .upsert({
              id: changed.id,
              name_hi: changed.nameHi,
              name_en: changed.nameEn,
              price: changed.price,
              cost_price: changed.costPrice,
              emoji: changed.emoji,
              category: changed.category,
              pre_pack_recommended: changed.prePackRecommended,
              is_active: changed.isActive,
            })
            .then(() => {});
        }
        return { ...prev, menuItems: nextItems };
      });
    },
    [persist]
  );

  const updateChecklist = useCallback(
    (patch: Partial<DailyChecklist>) => {
      persist((prev) => {
        const next = { ...prev.checklist, ...patch };
        if (!prev.isOfflineSimulated) {
          supabase
            .from('daily_checklists')
            .upsert({
              date: next.date,
              coupons_destroyed: next.couponsDestroyed,
              cash_boxes_emptied: next.cashBoxesEmptied,
              upi_sub_ids_verified: next.upiSubIdsVerified,
            })
            .then(() => {});
        }
        return { ...prev, checklist: next };
      });
    },
    [persist]
  );

  const updateManagerNote = useCallback(
    (recordId: string, note: string) => {
      persist((prev) => ({
        ...prev,
        records: prev.records.map((r) =>
          r.id === recordId ? { ...r, managerNote: note } : r
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('break_records')
          .update({ manager_note: note })
          .eq('id', recordId)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const toggleOfflineMode = useCallback(() => {
    persist((prev) => ({
      ...prev,
      isOfflineSimulated: !prev.isOfflineSimulated,
    }));
  }, [persist]);

  const syncAllPending = useCallback(async (): Promise<number> => {
    const pending = state.records.filter((r) => r.syncStatus === 'pending');
    if (pending.length === 0) {
      await refreshFromSupabase();
      return 0;
    }
    try {
      const { error } = await supabase
        .from('break_records')
        .upsert(pending.map(toDbBreakRecord));
      if (!error) {
        setCloudStatus('connected');
        persist((prev) => ({
          ...prev,
          isOfflineSimulated: false,
          records: prev.records.map((r) => ({ ...r, syncStatus: 'synced' })),
        }));
        return pending.length;
      }
    } catch {
      setCloudStatus('offline');
    }
    return 0;
  }, [state.records, persist, refreshFromSupabase]);

  const deleteBreakRecord = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        records: prev.records.filter((r) => r.id !== id),
      }));
      if (!state.isOfflineSimulated) {
        supabase.from('break_records').delete().eq('id', id).then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const adminSaveBreakCollection = useCallback(
    (params: {
      date: string;
      breakId: string;
      floorId: FloorId;
      staffId: string;
      cashTotalRs: number;
      floorUpiRs: number;
      couponsTotalRs: number;
      expectedRs: number;
      managerNote?: string;
    }) => {
      const id = `${params.date}_${params.breakId}_${params.floorId}`;
      const slot =
        state.breakSlots.find((b) => b.id === params.breakId) ??
        BREAK_SLOTS.find((b) => b.id === params.breakId) ??
        BREAK_SLOTS[0];
      const staff = state.staffMembers.find((s) => s.id === params.staffId);
      const actualTotalRs =
        params.cashTotalRs + params.floorUpiRs + params.couponsTotalRs;
      const varianceRs = actualTotalRs - params.expectedRs;
      const status =
        varianceRs < -30
          ? ('SHORTFALL' as const)
          : varianceRs < 0
          ? ('CHECK' as const)
          : ('OK' as const);

      const record: BreakRecord = {
        id,
        date: params.date,
        shift: slot.shift,
        breakId: slot.id,
        breakLabel: slot.labelHi,
        floorId: params.floorId,
        staffId: params.staffId,
        staffName: staff?.nameHi ?? staff?.nameEn ?? 'Admin Entry',
        openingStock: {},
        transfersIn: {},
        transfersOut: {},
        closingStock: {},
        wastage: [],
        soldStock: {},
        notesBreakdown: emptyNotes(),
        coinsRs: params.cashTotalRs,
        floorUpiRs: params.floorUpiRs,
        couponsRedeemed: emptyCoupons(),
        expectedRs: params.expectedRs,
        cashTotalRs: params.cashTotalRs,
        couponsTotalRs: params.couponsTotalRs,
        actualTotalRs,
        varianceRs,
        wastageValueRs: 0,
        status,
        openingLocked: true,
        submittedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        syncStatus: 'pending',
        managerNote: params.managerNote ?? 'Admin manual entry',
      };

      persist((prev) => {
        const idx = prev.records.findIndex((r) => r.id === id);
        const nextRecords = [...prev.records];
        if (idx >= 0) nextRecords[idx] = record;
        else nextRecords.unshift(record);
        return { ...prev, records: nextRecords };
      });
      pushRecordToSupabase(record);
    },
    [state.breakSlots, state.staffMembers, persist, pushRecordToSupabase]
  );

  const resetDemoDay = useCallback(() => {
    persist((prev) => ({
      ...prev,
      records: [],
      alerts: [],
      transfers: [],
      checklist: defaultChecklist(),
    }));
  }, [persist]);

  const addStaffMember = useCallback(
    (staff: Omit<StaffMember, 'id'>) => {
      const item: StaffMember = { ...staff, id: `staff_${Date.now()}` };
      persist((prev) => ({
        ...prev,
        staffMembers: [...prev.staffMembers, item],
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('staff_members')
          .upsert({
            id: item.id,
            name_hi: item.nameHi,
            name_en: item.nameEn,
            avatar_emoji: item.avatarEmoji,
            default_floor: item.defaultFloor,
            pin: item.pin,
            role: item.role,
            monthly_salary_rs: item.monthlySalaryRs,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const removeStaffMember = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        staffMembers: prev.staffMembers.filter(
          (s) => s.id !== id || s.role === 'manager'
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase.from('staff_members').delete().eq('id', id).then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>) => {
      const next: MenuItem = { ...item, id: `item_${Date.now()}` };
      persist((prev) => ({ ...prev, menuItems: [...prev.menuItems, next] }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('menu_items')
          .upsert({
            id: next.id,
            name_hi: next.nameHi,
            name_en: next.nameEn,
            price: next.price,
            cost_price: next.costPrice,
            emoji: next.emoji,
            category: next.category,
            pre_pack_recommended: next.prePackRecommended,
            is_active: next.isActive,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const removeMenuItem = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((m) => m.id !== id),
      }));
      if (!state.isOfflineSimulated) {
        supabase.from('menu_items').delete().eq('id', id).then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const addBreakSlot = useCallback(
    (slot: Omit<BreakSlot, 'id'>) => {
      const next: BreakSlot = { ...slot, id: `BRK_${Date.now()}` };
      persist((prev) => ({
        ...prev,
        breakSlots: [...prev.breakSlots, next],
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('break_slots')
          .upsert({
            id: next.id,
            shift: next.shift,
            break_number: next.breakNumber,
            label_hi: next.labelHi,
            label_en: next.labelEn,
            start_time: next.startTime,
            end_time: next.endTime,
            start_minutes: next.startMinutes,
            end_minutes: next.endMinutes,
            active_floors: next.activeFloors,
            stagger_note_hi: next.staggerNoteHi ?? null,
            stagger_note_en: next.staggerNoteEn ?? null,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const removeBreakSlot = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        breakSlots: prev.breakSlots.filter((b) => b.id !== id),
      }));
      if (!state.isOfflineSimulated) {
        supabase.from('break_slots').delete().eq('id', id).then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const setActiveCouponCycle = useCallback(
    (cycle: string) => {
      persist((prev) => {
        if (!prev.isOfflineSimulated) {
          supabase
            .from('app_settings')
            .upsert({
              id: 'default',
              theme_mode: prev.themeMode,
              active_coupon_cycle: cycle,
            })
            .then(() => {});
        }
        return { ...prev, activeCouponCycle: cycle };
      });
    },
    [persist]
  );

  const exportSettingsJson = useCallback(() => {
    return JSON.stringify(
      {
        themeMode: state.themeMode,
        activeCouponCycle: state.activeCouponCycle,
        staffMembers: state.staffMembers,
        floors: state.floors,
        breakSlots: state.breakSlots,
        menuItems: state.menuItems,
        couponBatches: state.couponBatches,
        redeemedCouponLogs: state.redeemedCouponLogs,
      },
      null,
      2
    );
  }, [state]);

  const restoreSettingsJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        persist((prev) => ({
          ...prev,
          themeMode: parsed.themeMode ?? prev.themeMode,
          activeCouponCycle:
            parsed.activeCouponCycle ?? prev.activeCouponCycle,
          staffMembers: Array.isArray(parsed.staffMembers)
            ? parsed.staffMembers
            : prev.staffMembers,
          floors: Array.isArray(parsed.floors) ? parsed.floors : prev.floors,
          breakSlots: Array.isArray(parsed.breakSlots)
            ? parsed.breakSlots
            : prev.breakSlots,
          menuItems: Array.isArray(parsed.menuItems)
            ? parsed.menuItems
            : prev.menuItems,
          couponBatches: Array.isArray(parsed.couponBatches)
            ? parsed.couponBatches
            : prev.couponBatches,
          redeemedCouponLogs: Array.isArray(parsed.redeemedCouponLogs)
            ? parsed.redeemedCouponLogs
            : prev.redeemedCouponLogs,
        }));
        return true;
      } catch {
        return false;
      }
    },
    [persist]
  );

  const validateAndRedeemCoupon = useCallback(
    (
      serial: number,
      floorId: FloorId,
      redeemIfValid = true
    ): CouponValidationResult => {
      const res = validateCouponSerial({
        serial,
        batches: state.couponBatches,
        redeemedLogs: state.redeemedCouponLogs,
        activeCycle: state.activeCouponCycle,
      });
      if (res.valid && redeemIfValid && res.couponType) {
        const log: RedeemedCouponLog = {
          serial,
          couponType: res.couponType,
          floorId,
          staffName: currentUser?.nameEn ?? 'Manager',
          redeemedAt: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          date: new Date().toISOString().slice(0, 10),
        };
        persist((prev) => ({
          ...prev,
          redeemedCouponLogs: [log, ...prev.redeemedCouponLogs],
        }));
      }
      return res;
    },
    [
      state.couponBatches,
      state.redeemedCouponLogs,
      state.activeCouponCycle,
      currentUser,
      persist,
    ]
  );

  const importCsvRecords = useCallback(
    (csvText: string): number => {
      const imported = parseReconciliationCsv(csvText);
      if (imported.length === 0) return 0;
      persist((prev) => ({
        ...prev,
        records: [...imported, ...prev.records],
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('break_records')
          .upsert(imported.map(toDbBreakRecord))
          .then(() => {});
      }
      return imported.length;
    },
    [persist, state.isOfflineSimulated]
  );

  const importUpiStatementCsv = useCallback(
    (csvText: string, fallbackFloor: FloorId): number => {
      const txs = parseUpiStatementCsv(csvText, fallbackFloor, state.breakSlots);
      if (txs.length === 0) return 0;

      persist((prev) => {
        const existingIds = new Set(prev.upiTransactions.map((t) => t.id));
        const fresh = txs.filter((t) => !existingIds.has(t.id));
        const allTxs = [...fresh, ...prev.upiTransactions];

        // Auto-sum into matching break_records
        const nextRecords = prev.records.map((r) => {
          const sumForBreak = allTxs
            .filter(
              (t) =>
                t.date === r.date &&
                t.breakId === r.breakId &&
                t.floorId === r.floorId
            )
            .reduce((s, t) => s + t.amountRs, 0);
          if (sumForBreak <= 0) return r;
          const actualTotalRs = r.cashTotalRs + sumForBreak + r.couponsTotalRs;
          const varianceRs = actualTotalRs - r.expectedRs;
          return {
            ...r,
            floorUpiRs: sumForBreak,
            actualTotalRs,
            varianceRs,
            status:
              varianceRs < -30
                ? ('SHORTFALL' as const)
                : varianceRs < 0
                ? ('CHECK' as const)
                : ('OK' as const),
          };
        });

        return { ...prev, upiTransactions: allTxs, records: nextRecords };
      });

      if (!state.isOfflineSimulated) {
        supabase
          .from('upi_transactions')
          .upsert(
            txs.map((t) => ({
              id: t.id,
              date: t.date,
              time: t.time,
              amount_rs: t.amountRs,
              provider: t.provider,
              merchant_sub_id: t.merchantSubId,
              floor_id: t.floorId,
              break_id: t.breakId,
              utr: t.utr ?? null,
            }))
          )
          .then(() => {});
      }
      return txs.length;
    },
    [state.breakSlots, state.isOfflineSimulated, persist]
  );

  const addStudentDue = useCallback(
    (due: Omit<StudentDue, 'id' | 'status'>) => {
      const item: StudentDue = {
        ...due,
        id: `due_${Date.now()}`,
        status: 'pending',
      };
      persist((prev) => ({
        ...prev,
        studentDues: [item, ...prev.studentDues],
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('student_dues')
          .insert({
            id: item.id,
            student_name: item.studentName,
            mobile: item.mobile,
            batch: item.batch,
            floor_id: item.floorId,
            date: item.date,
            amount_rs: item.amountRs,
            status: item.status,
            notes: item.notes ?? null,
          })
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const markStudentDuePaid = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        studentDues: prev.studentDues.map((d) =>
          d.id === id ? { ...d, status: 'paid' } : d
        ),
      }));
      if (!state.isOfflineSimulated) {
        supabase
          .from('student_dues')
          .update({ status: 'paid' })
          .eq('id', id)
          .then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const removeStudentDue = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        studentDues: prev.studentDues.filter((d) => d.id !== id),
      }));
      if (!state.isOfflineSimulated) {
        supabase.from('student_dues').delete().eq('id', id).then(() => {});
      }
    },
    [persist, state.isOfflineSimulated]
  );

  const setActiveBuildingId = useCallback(
    (id: string) => {
      persist((prev) => ({ ...prev, activeBuildingId: id }));
    },
    [persist]
  );

  const addBuilding = useCallback(
    (name: string, code: string) => {
      const b: BuildingConfig = {
        id: `bldg_${Date.now()}`,
        name: name.trim(),
        code: code.trim().toUpperCase(),
      };
      persist((prev) => ({
        ...prev,
        buildings: [...prev.buildings, b],
        activeBuildingId: b.id,
      }));
    },
    [persist]
  );

  const createHandoverLog = useCallback(
    (params: {
      breakId: string;
      floorId: FloorId;
      itemId: string;
      qtySent: number;
    }) => {
      const log: StockHandoverVerification = {
        id: `hov_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        date: new Date().toISOString().slice(0, 10),
        breakId: params.breakId,
        floorId: params.floorId,
        itemId: params.itemId,
        qtySent: params.qtySent,
        managerVerified: true,
        employeeVerified: false,
      };
      persist((prev) => ({
        ...prev,
        handoverVerifications: [log, ...prev.handoverVerifications],
      }));
    },
    [persist]
  );

  const verifyHandoverByEmployee = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        handoverVerifications: prev.handoverVerifications.map((h) =>
          h.id === id
            ? {
                ...h,
                employeeVerified: true,
                employeeName: currentUser?.nameEn ?? 'Staff',
              }
            : h
        ),
      }));
    },
    [persist, currentUser]
  );

  const pendingSyncCount = useMemo(
    () => state.records.filter((r) => r.syncStatus === 'pending').length,
    [state.records]
  );

  const value: CanteenContextValue = {
    hydrated,
    cloudStatus,
    themeMode: state.themeMode,
    colors,
    toggleTheme,
    language,
    setLanguage,
    currentUser,
    activeFloor,
    setActiveFloor,
    loginStaff,
    loginWithAdminCode,
    logout,
    buildings: state.buildings,
    activeBuildingId: state.activeBuildingId,
    setActiveBuildingId,
    addBuilding,
    handoverVerifications: state.handoverVerifications,
    breakTargets: state.breakTargets,
    centralInventory: state.centralInventory,
    createHandoverLog,
    verifyHandoverByEmployee,
    setFloorBreakTarget,
    setCarryForwardStock,
    adjustCentralInventory,
    claimExcessAlert,
    staffMembers: state.staffMembers,
    floors: state.floors,
    breakSlots: state.breakSlots,
    activeCouponCycle: state.activeCouponCycle,
    redeemedCouponLogs: state.redeemedCouponLogs,
    studentDues: state.studentDues,
    prebookings: state.prebookings,
    upiTransactions: state.upiTransactions,
    records: state.records,
    alerts: state.alerts,
    supplies: state.supplies,
    transfers: state.transfers,
    couponBatches: state.couponBatches,
    menuItems: state.menuItems,
    checklist: state.checklist,
    isOfflineSimulated: state.isOfflineSimulated,
    toggleOfflineMode,
    pendingSyncCount,
    syncAllPending,
    refreshFromSupabase,
    getOrCreateDraftBreak,
    lockOpeningStock,
    unlockOpeningWithManagerPin,
    submitBreakClosing,
    sendRefillAlert,
    updateAlertStatus,
    addSupplyDelivery,
    markVendorSupplyPaid,
    addPrebooking,
    updatePrebookingStatus,
    recordStockTransfer,
    addCouponBatch,
    updateCouponBatchStage,
    toggleMenuItemActive,
    updateChecklist,
    updateManagerNote,
    adminSaveBreakCollection,
    deleteBreakRecord,
    resetDemoDay,
    addStaffMember,
    removeStaffMember,
    addMenuItem,
    removeMenuItem,
    addBreakSlot,
    removeBreakSlot,
    setActiveCouponCycle,
    exportSettingsJson,
    restoreSettingsJson,
    validateAndRedeemCoupon,
    importCsvRecords,
    importUpiStatementCsv,
    addStudentDue,
    markStudentDuePaid,
    removeStudentDue,
  };

  return (
    <CanteenContext.Provider value={value}>{children}</CanteenContext.Provider>
  );
};

export function useCanteen() {
  const ctx = useContext(CanteenContext);
  if (!ctx) throw new Error('useCanteen must be used inside CanteenProvider');
  return ctx;
}
