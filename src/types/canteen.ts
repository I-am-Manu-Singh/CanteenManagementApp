export type FloorId = 'basement' | 'floor1' | 'floor2' | 'floor3' | 'floor4';
export type ShiftId = 'morning' | 'evening';
export type LanguageMode = 'hi' | 'en';
export type NoteDenom = 500 | 200 | 100 | 50 | 20 | 10;
export type ReconciliationStatus = 'OK' | 'CHECK' | 'SHORTFALL';
export type SyncStatus = 'pending' | 'synced';

export type CouponTypeId =
  | 'samosa_yellow_12'
  | 'snack_blue_10'
  | 'combo_green_20'
  | 'samosa_pink_12';

export interface FloorConfig {
  id: FloorId;
  nameHi: string;
  nameEn: string;
  shortLabel: string;
  color: string;
  merchantSubId: string;
  roomsMorning: string;
  roomsEvening: string;
  recommendedStaffMorning: number;
  recommendedStaffEvening: number;
}

export interface BreakSlot {
  id: string;
  shift: ShiftId;
  breakNumber: number;
  labelHi: string;
  labelEn: string;
  startTime: string; // HH:mm 24h
  endTime: string;   // HH:mm 24h
  startMinutes: number;
  endMinutes: number;
  activeFloors: FloorId[];
  staggerNoteHi?: string;
  staggerNoteEn?: string;
}

export interface MenuItem {
  id: string;
  nameHi: string;
  nameEn: string;
  price: number;
  costPrice: number;
  emoji: string;
  category: 'hot' | 'packaged' | 'beverage' | 'combo';
  prePackRecommended: boolean;
  isActive: boolean;
}

export interface StaffMember {
  id: string;
  nameHi: string;
  nameEn: string;
  avatarEmoji: string;
  defaultFloor: FloorId;
  pin: string;
  role: 'staff' | 'runner' | 'floater' | 'manager';
  monthlySalaryRs: number;
}

export interface CouponDefinition {
  id: CouponTypeId;
  nameHi: string;
  nameEn: string;
  valueRs: number;
  colorHex: string;
  bgHex: string;
  cycleLabel: string;
}

export type StockMap = Record<string, number>;
export type NotesMap = Record<NoteDenom, number>;
export type CouponCountMap = Record<CouponTypeId, number>;

export interface WastageEntry {
  itemId: string;
  qty: number;
  reasonHi: string;
  photoUri?: string;
  timestamp: string;
}

export interface BreakRecord {
  id: string;
  date: string; // YYYY-MM-DD
  shift: ShiftId;
  breakId: string;
  breakLabel: string;
  floorId: FloorId;
  staffId: string;
  staffName: string;
  openingStock: StockMap;
  transfersIn: StockMap;
  transfersOut: StockMap;
  closingStock: StockMap;
  wastage: WastageEntry[];
  soldStock: StockMap;
  notesBreakdown: NotesMap;
  coinsRs: number;
  floorUpiRs: number;
  couponsRedeemed: CouponCountMap;
  expectedRs: number;
  cashTotalRs: number;
  couponsTotalRs: number;
  actualTotalRs: number;
  varianceRs: number;
  wastageValueRs: number;
  status: ReconciliationStatus;
  openingLocked: boolean;
  submittedAt?: string;
  syncStatus: SyncStatus;
  managerNote?: string;
}

export interface RefillAlert {
  id: string;
  timestamp: string;
  floorId: FloorId;
  staffId: string;
  staffName: string;
  itemId: string;
  alertType?: 'low' | 'excess';
  qty?: number;
  claimedByFloor?: FloorId;
  messageHi: string;
  status: 'open' | 'dispatched' | 'resolved';
}

export interface BreakTargetConfig {
  id: string; // `${floorId}_${breakId}`
  floorId: FloorId;
  breakId: string;
  targetStock: StockMap;
  carryForwardStock: StockMap;
}

export interface CentralInventoryItem {
  itemId: string;
  qtyInStock: number;
  minThreshold: number;
}

export interface SupplyDelivery {
  id: string;
  date: string;
  batch: ShiftId;
  vendorName: string;
  vendorPhone?: string;
  itemId: string;
  qty: number;
  unitCostRs: number;
  transportCostRs: number;
  paymentStatus?: 'paid' | 'due';
  dueDays?: number;
  deliveryTime?: string;
  billPhotoUri?: string;
  notes?: string;
}

export interface StudentPrebooking {
  id: string;
  date: string;
  studentName: string;
  studentPhone: string;
  batch: string;
  floorId: FloorId;
  breakId: string;
  itemId: string;
  itemName: string;
  qty: number;
  amountRs: number;
  paid: boolean;
  status: 'pending' | 'prepared' | 'delivered';
}

export interface StockTransfer {
  id: string;
  timestamp: string;
  date: string;
  breakId: string;
  fromFloor: FloorId;
  toFloor: FloorId;
  itemId: string;
  qty: number;
  runnerName: string;
}

export interface BuildingConfig {
  id: string;
  name: string;
  code: string;
}

export interface CouponBatchSale {
  id: string;
  date: string;
  bundleName: string;
  couponType?: CouponTypeId;
  serialStart?: number;
  serialEnd?: number;
  studentName?: string;
  studentPhone?: string;
  validFrom?: string;
  validTo?: string;
  buildingId?: string;
  cashReceivedRs: number;
  faceValueIssuedRs: number;
  couponCount: number;
  cycleLabel: string;
  stage?: 'printed' | 'stamped' | 'sold' | 'destroyed';
}

export interface StockHandoverVerification {
  id: string;
  timestamp: string;
  date: string;
  breakId: string;
  floorId: FloorId;
  itemId: string;
  qtySent: number;
  managerVerified: boolean;
  employeeVerified: boolean;
  employeeName?: string;
}

export interface UpiTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  amountRs: number;
  provider: 'paytm' | 'phonepe' | 'upi';
  merchantSubId: string;
  floorId: FloorId;
  breakId: string;
  utr?: string;
}

export interface DailyChecklist {
  date: string;
  couponsDestroyed: boolean;
  cashBoxesEmptied: boolean;
  upiSubIdsVerified: boolean;
}

export interface RedeemedCouponLog {
  serial: number;
  couponType: CouponTypeId;
  floorId: FloorId;
  staffName: string;
  redeemedAt: string;
  date: string;
}

export interface CouponValidationResult {
  valid: boolean;
  reason: 'OK' | 'NOT_FOUND' | 'ALREADY_REDEEMED' | 'EXPIRED_CYCLE' | 'DESTROYED';
  message: string;
  couponType?: CouponTypeId;
  valueRs?: number;
  previousRedemption?: RedeemedCouponLog;
}

export interface StudentDue {
  id: string;
  studentName: string;
  mobile: string;
  batch: string;
  floorId: FloorId;
  date: string;
  amountRs: number;
  status: 'pending' | 'paid';
  notes?: string;
}

