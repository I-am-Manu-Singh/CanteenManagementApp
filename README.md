<p align="center">
  <img src="./assets/icon.png" alt="CW Canteen Hub Logo" width="110" />
</p>

<h1 align="center">CareerWill Kota Canteen — Management App</h1>

<p align="center">
  End-to-end React Native (Expo) + Supabase canteen operations, break reconciliation, 24×7 POS, and anti-pilferage coupon management app.
</p>

---

## Key Features

### Employee & Counter Operations
- **4-Step Break Workflow**: Opening Stock Check → Rush Standby & Floor Share → Closing Stock & Wastage Photo → Cash Denomination & Smartbox UPI Subtraction.
- **Live Camera Coupon Scanner** (`CouponScannerModal`): Scan student QR/barcodes via `expo-camera` (or serial input) to verify **Unused & Active** vs **Already Used**, view owner/batch details, and redeem/sync to Supabase.
- **24×7 POS Counter** (`PosCounterModal`): Tap-to-add cart, Cash / UPI / Coupon payment modes, and instant **Print Receipt** or **Save PDF** (`expo-print` + `expo-sharing`).
- **Quick Access**: Scan Coupon & 24×7 POS buttons available directly on `LoginScreen` and `EmployeeScreen`.

### Manager & Admin Dashboard
- **Overview**: Today-first KPIs, **Daily** (Break-by-Break Today vs Yesterday vs 7-Day Avg), **Weekly** (`M–Su`), **Monthly** (Calendar grid), and **Yearly** (`Jan–Dec`) charts, plus **Floor Revenue & Collection Mix**.
- **Audit & CSV**: Today-default filter, `+ Manual` entry (with Smartbox subtraction), **⚡ Fast Feed** (`From–To` date range **Floor × Break** editable table), `Edit / Overwrite`, `Delete`, and CSV/HTML export.
- **Zero-Waste Coupon Print & Live Tracker** (`CouponPrintModal`): Full-sheet **A4** (`40/page`), **A5** (`21/page`), and **A3** (`84/page`) coupon printing with auto-locked serials to prevent duplicates and live **Printed / Used / Active in Hands** counts.
- **Supply, Cook & Vendor Logs**: Next-break cook requirements, carryforwards, vendor dues/reminders (WhatsApp/Call), and pre-booking items.
- **Student Dues & Admin Settings**: Manage buildings, floors, breaks, menu items, staff PINs, and light/dark themes.

---

## Architecture

```text
+-------------------------------------------------------+
|                React Native / Expo UI                 |
|  LoginScreen  |  EmployeeScreen  |  ManagerScreen     |
|  CouponScannerModal | PosCounterModal | CouponPrint   |
+---------------------------+---------------------------+
                            |
                            v
+-------------------------------------------------------+
|           canteenStore.tsx (State & Actions)          |
|  - Offline-first AsyncStorage persistence             |
|  - Smartbox UPI delta & variance reconciliation       |
|  - Automatic background sync queue                    |
+---------------------------+---------------------------+
                            |
                            v
+-------------------------------------------------------+
|                Supabase (PostgreSQL)                  |
|  break_records | coupon_batches | redeemed_coupon_logs|
|  vendor_logs   | student_dues   | handover_logs       |
+-------------------------------------------------------+
```

---

## Project Structure

- `App.tsx` — Root entry point & navigation shell
- `src/store/canteenStore.tsx` — Central state, `AsyncStorage` persistence, and Supabase sync
- `src/data/canteenConfig.ts` — Default buildings, floors, breaks, menu items, and coupon definitions
- `src/screens/LoginScreen.tsx` — Staff PIN login, Admin code, Quick Scan Coupon & 24×7 POS
- `src/screens/EmployeeScreen.tsx` — 4-step break workflow, Smartbox UPI, Wastage photo, POS & Scanner
- `src/screens/ManagerScreen.tsx` — Overview charts, Audit & CSV, Fast Feed table, Supply & Cook, Coupons
- `src/components/CouponScannerModal.tsx` — Live camera QR/barcode coupon verification & redemption
- `src/components/PosCounterModal.tsx` — 24×7 POS counter with Print & PDF receipt export
- `src/components/CouponPrintModal.tsx` — Zero-waste A4/A5/A3 coupon sheet generator & live tracker
- `src/components/AdminSettingsTab.tsx` — Buildings, floors, breaks, menu & staff management
- `supabase/schema.sql` — PostgreSQL tables & RLS policies

---

## Database Schema

All tables are defined in [`supabase/schema.sql`](./supabase/schema.sql):
- `break_records` — Per-date, per-break, per-floor Cash, UPI, Coupons, Expected, Variance & Sync status (also stores `POS_24X7` sales)
- `coupon_batches` — Printed/sold coupon serial ranges (`serial_start`, `serial_end`, `cycle_label`, `stage`)
- `redeemed_coupon_logs` — Individual redeemed coupon serials, floor, staff, and timestamp
- `handover_logs`, `vendor_logs`, `student_dues`, `prebookings` — Operations & credit tracking
