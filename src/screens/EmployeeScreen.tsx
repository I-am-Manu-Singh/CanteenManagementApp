import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  COUPON_DEFINITIONS,
  NOTE_DENOMS,
} from '../data/canteenConfig';
import { useCanteen } from '../store/canteenStore';
import { CouponScannerModal } from '../components/CouponScannerModal';
import { PosCounterModal } from '../components/PosCounterModal';
import {
  CouponCountMap,
  CouponTypeId,
  NoteDenom,
  NotesMap,
  StockMap,
  WastageEntry,
} from '../types/canteen';
import {
  buildHindiVoiceSummary,
  computeBreakFinancials,
  detectActiveBreakSlot,
  formatBreakCountdown,
} from '../utils/reconciliation';
import { speakHindi, triggerHaptic } from '../utils/speech';

type StepTab = 'open' | 'rush' | 'close' | 'cash';

export const EmployeeScreen: React.FC = () => {
  const {
    currentUser,
    activeFloor,
    setActiveFloor,
    logout,
    language,
    setLanguage,
    themeMode,
    toggleTheme,
    menuItems,
    floors,
    buildings,
    activeBuildingId,
    setActiveBuildingId,
    breakSlots,
    colors,
    isOfflineSimulated,
    toggleOfflineMode,
    pendingSyncCount,
    syncAllPending,
    getOrCreateDraftBreak,
    lockOpeningStock,
    unlockOpeningWithManagerPin,
    submitBreakClosing,
    sendRefillAlert,
    createHandoverLog,
    handoverVerifications,
    verifyHandoverByEmployee,
    alerts,
    records,
    setCarryForwardStock,
    claimExcessAlert,
  } = useCanteen();

  const hi = language === 'hi';
  const [scannerOpen, setScannerOpen] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const { width } = useWindowDimensions();
  const isWide = width >= 720;

  const activeItems = useMemo(
    () => menuItems.filter((m) => m.isActive),
    [menuItems]
  );

  const [selectedBreakId, setSelectedBreakId] = useState<string>(
    () => detectActiveBreakSlot().id
  );
  const [step, setStep] = useState<StepTab>('open');

  const draft = getOrCreateDraftBreak(selectedBreakId, activeFloor);

  const [openingStock, setOpeningStock] = useState<StockMap>(draft.openingStock);
  const [closingStock, setClosingStock] = useState<StockMap>(draft.closingStock);
  const [wastage, setWastage] = useState<WastageEntry[]>(draft.wastage);
  const [notes, setNotes] = useState<NotesMap>(draft.notesBreakdown);
  const [coinsRs, setCoinsRs] = useState<number>(draft.coinsRs);
  const [floorUpiRs, setFloorUpiRs] = useState<number>(draft.floorUpiRs);
  const [smartboxTotalRs, setSmartboxTotalRs] = useState<number>(0);
  const [coupons, setCoupons] = useState<CouponCountMap>(draft.couponsRedeemed);

  const [unlockModalVisible, setUnlockModalVisible] = useState(false);
  const [bldgModalVisible, setBldgModalVisible] = useState(false);
  const [managerPinInput, setManagerPinInput] = useState('');
  const [beforeCheckStock, setBeforeCheckStock] = useState<StockMap>({});
  const [toastMsg, setToastMsg] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const countdownInfo = useMemo(
    () => formatBreakCountdown(breakSlots, now, hi),
    [breakSlots, now, hi]
  );

  useEffect(() => {
    const d = getOrCreateDraftBreak(selectedBreakId, activeFloor);
    setOpeningStock(d.openingStock);
    setClosingStock(d.closingStock);
    setWastage(d.wastage);
    setNotes(d.notesBreakdown);
    setCoinsRs(d.coinsRs);
    setFloorUpiRs(d.floorUpiRs);
    setCoupons(d.couponsRedeemed);
  }, [selectedBreakId, activeFloor, draft.id]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2600);
  };

  const prevBreaksUpiToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return records
      .filter(
        (r) =>
          r.date === today &&
          r.floorId === activeFloor &&
          r.breakId !== selectedBreakId
      )
      .reduce((s, r) => s + r.floorUpiRs, 0);
  }, [records, activeFloor, selectedBreakId]);
  const floorInfo = floors.find((f) => f.id === activeFloor) ?? floors[0];
  const breakInfo =
    breakSlots.find((b) => b.id === selectedBreakId) ?? breakSlots[0];

  const getItemIcon = (
    emojiOrIcon: string,
    cat: string
  ): keyof typeof Ionicons.glyphMap => {
    const valid = [
      'flame',
      'fast-food',
      'cafe',
      'restaurant',
      'ice-cream',
      'wine',
      'pizza',
      'nutrition',
    ];
    if (valid.includes(emojiOrIcon)) return emojiOrIcon as any;
    if (cat === 'hot') return 'flame';
    if (cat === 'beverage') return 'cafe';
    if (cat === 'combo') return 'restaurant';
    return 'fast-food';
  };

  const financials = useMemo(
    () =>
      computeBreakFinancials({
        openingStock,
        transfersIn: draft.transfersIn,
        transfersOut: draft.transfersOut,
        closingStock,
        wastage,
        notesBreakdown: notes,
        coinsRs,
        floorUpiRs,
        couponsRedeemed: coupons,
        items: activeItems,
      }),
    [
      openingStock,
      draft.transfersIn,
      draft.transfersOut,
      closingStock,
      wastage,
      notes,
      coinsRs,
      floorUpiRs,
      coupons,
      activeItems,
    ]
  );

  const adjStock = (
    setter: React.Dispatch<React.SetStateAction<StockMap>>,
    itemId: string,
    delta: number
  ) => {
    triggerHaptic('light');
    setter((prev) => ({
      ...prev,
      [itemId]: Math.max(0, (prev[itemId] ?? 0) + delta),
    }));
  };

  const adjNote = (denom: NoteDenom, delta: number) => {
    triggerHaptic('light');
    setNotes((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] ?? 0) + delta),
    }));
  };

  const adjCoupon = (id: CouponTypeId, delta: number) => {
    triggerHaptic('light');
    setCoupons((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? 0) + delta),
    }));
  };

  const handleLockOpening = () => {
    triggerHaptic('success');
    lockOpeningStock(selectedBreakId, activeFloor, openingStock);
    speakHindi(
      `${floorInfo.nameHi.split(' ')[0]} का ओपनिंग माल लॉक हो गया। अब ब्रेक शुरू करें।`
    );
    showToast(hi ? 'ओपनिंग माल लॉक हो गया!' : 'Opening stock locked!');
    setStep('rush');
  };

  const handleManagerUnlock = () => {
    const ok = unlockOpeningWithManagerPin(
      selectedBreakId,
      activeFloor,
      managerPinInput
    );
    if (ok) {
      triggerHaptic('success');
      setUnlockModalVisible(false);
      setManagerPinInput('');
      showToast(hi ? 'मैनेजर पिन से अनलॉक हुआ' : 'Unlocked by Manager PIN');
    } else {
      triggerHaptic('warning');
      Alert.alert(
        hi ? 'गलत पिन' : 'Wrong PIN',
        hi ? 'कृपया सही मैनेजर पिन डालें।' : 'Please enter valid Manager PIN.'
      );
    }
  };

  const handleAddWastagePhoto = async (itemId: string) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      let uri: string | undefined;
      if (perm.granted) {
        const res = await ImagePicker.launchCameraAsync({
          quality: 0.4,
          allowsEditing: false,
        });
        if (!res.canceled && res.assets[0]) uri = res.assets[0].uri;
      } else {
        const lib = await ImagePicker.launchImageLibraryAsync({ quality: 0.4 });
        if (!lib.canceled && lib.assets[0]) uri = lib.assets[0].uri;
      }

      if (uri) {
        triggerHaptic('medium');
        setWastage((prev) => {
          const idx = prev.findIndex((w) => w.itemId === itemId);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = {
              ...copy[idx],
              qty: copy[idx].qty + 1,
              photoUri: uri,
              timestamp: new Date().toLocaleTimeString(),
            };
            return copy;
          }
          return [
            ...prev,
            {
              itemId,
              qty: 1,
              reasonHi: 'खराब / गिरा हुआ माल',
              photoUri: uri,
              timestamp: new Date().toLocaleTimeString(),
            },
          ];
        });
        showToast(hi ? 'खराब माल का फोटो जुड़ गया' : 'Wastage photo attached');
      }
    } catch {
      Alert.alert('Camera Error', 'Could not capture photo.');
    }
  };

  const handleVoiceReadback = () => {
    triggerHaptic('medium');
    const text = buildHindiVoiceSummary({
      floorId: activeFloor,
      expectedRs: financials.expectedRs,
      cashTotalRs: financials.cashTotalRs,
      floorUpiRs,
      couponsTotalRs: financials.couponsTotalRs,
      actualTotalRs: financials.actualTotalRs,
      varianceRs: financials.varianceRs,
    });
    speakHindi(text);
  };

  const handleSubmitClosing = () => {
    triggerHaptic('success');
    const saved = submitBreakClosing({
      breakId: selectedBreakId,
      floorId: activeFloor,
      openingStock,
      closingStock,
      wastage,
      notesBreakdown: notes,
      coinsRs,
      floorUpiRs,
      couponsRedeemed: coupons,
    });

    const msg =
      saved.syncStatus === 'pending'
        ? hi
          ? 'ऑफ़लाइन सेव हुआ (नेटवर्क आने पर सिंक होगा)'
          : 'Saved offline (will sync when online)'
        : hi
        ? 'ब्रेक हिसाब सेव हो गया!'
        : 'Break closing saved!';
    showToast(msg);
    speakHindi(
      saved.varianceRs < -30
        ? `सावधान, ${Math.abs(saved.varianceRs)} रुपये कम हैं। रिकॉर्ड सेव हो गया।`
        : 'ब्रेक का पूरा हिसाब सेव हो गया। धन्यवाद।'
    );
  };

  const activeBuilding =
    buildings.find((b) => b.id === activeBuildingId) ?? buildings[0];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.topTitle, { color: colors.text }]}>
            {hi ? currentUser?.nameHi : currentUser?.nameEn} •{' '}
            <Text style={{ color: floorInfo.color }}>
              {hi ? floorInfo.nameHi : floorInfo.nameEn}
            </Text>
          </Text>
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
            onPress={() => setLanguage(hi ? 'en' : 'hi')}
          >
            <Text style={[styles.pillText, { color: colors.text }]}>
              {hi ? 'EN' : 'हिंदी'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.pillBtn,
              {
                backgroundColor: colors.card2,
                borderColor: isOfflineSimulated ? colors.amber : colors.border,
              },
            ]}
            onPress={() => {
              if (isOfflineSimulated && pendingSyncCount > 0) {
                syncAllPending();
                showToast(hi ? 'सभी रिकॉर्ड सिंक हो गए!' : 'All records synced!');
              } else {
                toggleOfflineMode();
              }
            }}
          >
            <Ionicons
              name={isOfflineSimulated ? 'cloud-offline' : 'cloud-done'}
              size={14}
              color={isOfflineSimulated ? colors.amber : colors.green}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={16} color={colors.red} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Single-Row Current Break (Auto-Selected) + Stationed Floor Chip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.breakStrip}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 12, alignItems: 'center' }}
      >
        <View
          style={[
            styles.tipPill,
            {
              backgroundColor: countdownInfo.isLive
                ? 'rgba(34,197,94,0.16)'
                : 'rgba(245,158,11,0.14)',
            },
          ]}
        >
          <Ionicons
            name="timer"
            size={13}
            color={countdownInfo.isLive ? colors.green : colors.amber}
          />
          <Text
            style={[
              styles.tipPillText,
              { color: countdownInfo.isLive ? colors.green : colors.amber },
            ]}
          >
            {countdownInfo.countdown} • {breakInfo.labelHi}
          </Text>
        </View>
        {floors.map((fl) => {
          const active = fl.id === activeFloor;
          return (
            <TouchableOpacity
              key={fl.id}
              style={[
                styles.miniFloor,
                { backgroundColor: colors.card, borderColor: colors.border },
                active && { backgroundColor: fl.color, borderColor: fl.color },
              ]}
              onPress={() => setActiveFloor(fl.id)}
            >
              <Text
                style={[
                  styles.miniFloorText,
                  { color: active ? colors.bg : colors.text },
                  active && { fontWeight: '900' },
                ]}
              >
                {active ? `📍 ${fl.shortLabel}` : fl.shortLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 4-Step Tabs */}
      <View
        style={[
          styles.tabBar,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {(
          [
            { id: 'open', label: hi ? '1. माल/जांच' : '1. Open/Check' },
            { id: 'rush', label: hi ? '2. ब्रेक/शेयर' : '2. Rush/Share' },
            { id: 'close', label: hi ? '3. बचा माल' : '3. Close' },
            { id: 'cash', label: hi ? '4. नकद/UPI' : '4. Cash/UPI' },
          ] as { id: StepTab; label: string }[]
        ).map((t) => {
          const active = step === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[
                styles.tabBtn,
                active && { backgroundColor: colors.cyan },
              ]}
              onPress={() => {
                triggerHaptic('light');
                setStep(t.id);
              }}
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
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ padding: 14, paddingBottom: 110 }}
      >
        {/* STEP 1: OPENING STOCK */}
        {step === 'open' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.cyan }]}>
                {hi
                  ? 'ब्रेक से पहले मिला माल (Opening)'
                  : 'Opening Stock Before Break'}
              </Text>
              {draft.openingLocked && (
                <TouchableOpacity
                  onPress={() => setUnlockModalVisible(true)}
                  style={styles.lockBadge}
                >
                  <Ionicons name="lock-closed" size={12} color={colors.amber} />
                  <Text style={[styles.lockBadgeText, { color: colors.amber }]}>
                    Locked
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {activeItems.map((item) => {
              const qty = openingStock[item.id] ?? 0;
              const tIn = draft.transfersIn[item.id] ?? 0;
              const estItemSale = (qty + tIn) * item.price;
              const cfQty = beforeCheckStock[item.id] ?? 0;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.itemRow}>
                    <Ionicons
                      name={getItemIcon(item.emoji, item.category)}
                      size={28}
                      color={colors.amber}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemHi, { color: colors.text }]}>
                        {hi ? item.nameHi : item.nameEn}
                      </Text>
                      <Text style={[styles.itemSub, { color: colors.muted }]}>
                        ₹{item.price} • Est Sale: ₹{estItemSale}
                        {tIn > 0 ? ` (+${tIn} transfer)` : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.bigQty, { color: colors.amber }]}>
                        {qty}
                      </Text>
                      <Text style={{ fontSize: 10, color: colors.muted }}>
                        {hi ? 'एडमिन स्टॉक' : 'Admin Set'}
                      </Text>
                    </View>
                  </View>

                  {item.category !== 'hot' && (
                    <View style={[styles.itemRow, { marginTop: 8, paddingTop: 8, borderTopWidth: 0.5, borderColor: colors.border }]}>
                      <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800', flex: 1 }}>
                        {hi ? 'आगे ले जाने वाला बचा माल (Carry Forward):' : 'Carry-Forward Left:'}
                      </Text>
                      <TextInput
                        keyboardType="numeric"
                        value={String(cfQty)}
                        onChangeText={(val) =>
                          setBeforeCheckStock((p) => ({
                            ...p,
                            [item.id]: Math.max(0, parseInt(val || '0', 10) || 0),
                          }))
                        }
                        style={{
                          color: colors.cyan,
                          fontWeight: '900',
                          fontSize: 16,
                          borderBottomWidth: 1,
                          borderColor: colors.border,
                          minWidth: 48,
                          textAlign: 'right',
                        }}
                      />
                    </View>
                  )}
                </View>
              );
            })}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.green }]}
              onPress={() => {
                setCarryForwardStock(activeFloor, selectedBreakId, beforeCheckStock);
                activeItems.forEach((it) => {
                  const q = beforeCheckStock[it.id] ?? 0;
                  if (q > 0) {
                    createHandoverLog({
                      breakId: selectedBreakId,
                      floorId: activeFloor,
                      itemId: it.id,
                      qtySent: q,
                    });
                  }
                });
                showToast(
                  hi
                    ? 'कैरी-फॉरवर्ड और जांच एडमिन को भेजी गई!'
                    : 'Carry-forward & check synced to Admin!'
                );
                setStep('rush');
              }}
            >
              <Ionicons name="checkmark-done" size={16} color={colors.bg} />
              <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                {hi ? 'जांच पक्का करें और आगे बढ़ें' : 'Verify & Start Break'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STEP 2: RUSH STANDBY MODE & FLOOR SHARE */}
        {step === 'rush' && (
          <View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.cyan,
                  backgroundColor: colors.card,
                }}
                onPress={() => setScannerOpen(true)}
              >
                <Ionicons name="qr-code-outline" size={16} color={colors.cyan} />
                <Text style={{ color: colors.cyan, fontWeight: '900', fontSize: 12 }}>
                  {hi ? 'कूपन स्कैन' : 'Scan Coupon'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.green,
                  backgroundColor: colors.card,
                }}
                onPress={() => setPosOpen(true)}
              >
                <Ionicons name="cart-outline" size={16} color={colors.green} />
                <Text style={{ color: colors.green, fontWeight: '900', fontSize: 12 }}>
                  24×7 POS
                </Text>
              </TouchableOpacity>
            </View>
            <CouponScannerModal
              visible={scannerOpen}
              onClose={() => setScannerOpen(false)}
              floorId={activeFloor}
            />
            <PosCounterModal
              visible={posOpen}
              onClose={() => setPosOpen(false)}
              floorId={activeFloor}
            />
            <View
              style={[
                styles.ruleBanner,
                { borderColor: colors.cyan, backgroundColor: colors.card },
              ]}
            >
              <Text style={[styles.ruleTitle, { color: colors.cyan }]}>
                {hi ? '10-मिनट भीड़ नियम (Rush Rules)' : '10-Minute Rush Rules'}
              </Text>
              <Text style={[styles.ruleText, { color: colors.text }]}>
                {hi
                  ? '1. बेल से 5 मिनट पहले 70% समोसे पैक रखें।\n2. बिना Soundbox आवाज़ के खाना न दें।\n3. कूपन सीधा जार में डलवाएं।'
                  : '1. Pre-pack 70% of hot items 5 mins before bell.\n2. Never accept screenshots — verify Soundbox.\n3. Drop coupons directly in jar.'}
              </Text>
            </View>

            <Text style={[styles.sectionTitle, { color: colors.cyan }]}>
              {hi
                ? 'माल कम पड़े तो एक बटन दबाएं (Refill Alert)'
                : 'Tap Item for Instant Refill Alert'}
            </Text>
            <View style={styles.refillGrid}>
              {activeItems.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.refillCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Ionicons
                    name={getItemIcon(item.emoji, item.category)}
                    size={28}
                    color={colors.amber}
                  />
                  <Text style={[styles.refillName, { color: colors.text }]}>
                    {hi ? item.nameHi : item.nameEn}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, width: '100%' }}>
                    <TouchableOpacity
                      style={{ flex: 1, backgroundColor: 'rgba(239,68,68,0.18)', padding: 6, borderRadius: 6, alignItems: 'center' }}
                      onPress={() => {
                        triggerHaptic('warning');
                        sendRefillAlert(activeFloor, item.id, 'low', 0);
                        showToast(hi ? 'कम माल अलर्ट भेजा!' : 'Low alert sent!');
                      }}
                    >
                      <Text style={{ color: colors.red, fontWeight: '900', fontSize: 10 }}>
                        {hi ? 'कम है' : 'LOW'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ flex: 1, backgroundColor: 'rgba(34,197,94,0.18)', padding: 6, borderRadius: 6, alignItems: 'center' }}
                      onPress={() => {
                        triggerHaptic('light');
                        sendRefillAlert(activeFloor, item.id, 'excess', 10);
                        showToast(hi ? 'अतिरिक्त माल शेयर किया!' : 'Excess shared!');
                      }}
                    >
                      <Text style={{ color: colors.green, fontWeight: '900', fontSize: 10 }}>
                        {hi ? 'ज़्यादा है' : 'EXCESS'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            {/* Other Floors' Excess / Low Alerts */}
            {alerts.filter((a) => a.floorId !== activeFloor && a.status === 'open').length > 0 && (
              <View style={{ marginTop: 14 }}>
                <Text style={[styles.sectionTitle, { color: colors.amber }]}>
                  {hi ? 'अन्य फ़्लोर से अलर्ट (Share / Claim)' : 'Other Floors Stock Alerts'}
                </Text>
                {alerts
                  .filter((a) => a.floorId !== activeFloor && a.status === 'open')
                  .slice(0, 5)
                  .map((al) => (
                    <View
                      key={al.id}
                      style={[
                        styles.itemCard,
                        { backgroundColor: colors.card, borderColor: colors.border },
                      ]}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        {al.messageHi} ({al.staffName})
                      </Text>
                      {al.alertType === 'excess' && (
                        <TouchableOpacity
                          style={{ marginTop: 6, backgroundColor: colors.cyan, padding: 6, borderRadius: 6, alignItems: 'center' }}
                          onPress={() => {
                            claimExcessAlert(al.id, activeFloor);
                            showToast(hi ? 'माल माँग लिया गया!' : 'Excess stock claimed!');
                          }}
                        >
                          <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 11 }}>
                            {hi ? 'मेरे फ़्लोर पर भेजें (Claim)' : 'Request for My Floor'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.cyan, marginTop: 18 },
              ]}
              onPress={() => setStep('close')}
            >
              <Ionicons name="stop-circle" size={16} color={colors.bg} />
              <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                {hi
                  ? 'ब्रेक खत्म करें → बचा माल गिनें'
                  : 'End Break → Count Closing'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STEP 3: CLOSING STOCK & WASTAGE */}
        {step === 'close' && (
          <View>
            <Text style={[styles.sectionTitle, { color: colors.cyan }]}>
              {hi ? 'बचा हुआ माल गिनें (Closing)' : 'Closing Stock Count'}
            </Text>
            {activeItems.map((item) => {
              const open =
                (openingStock[item.id] ?? 0) +
                (draft.transfersIn[item.id] ?? 0) -
                (draft.transfersOut[item.id] ?? 0);
              const close = closingStock[item.id] ?? 0;
              const sold = financials.soldStock[item.id] ?? 0;
              const wastedQty = wastage
                .filter((w) => w.itemId === item.id)
                .reduce((s, w) => s + w.qty, 0);

              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.itemRow}>
                    <Ionicons
                      name={getItemIcon(item.emoji, item.category)}
                      size={28}
                      color={colors.amber}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemHi, { color: colors.text }]}>
                        {hi ? item.nameHi : item.nameEn}
                      </Text>
                      <Text style={[styles.itemSub, { color: colors.muted }]}>
                        Open: {open} • Sold: {sold} • Waste: {wastedQty}
                      </Text>
                    </View>
                    <TextInput
                      keyboardType="numeric"
                      value={String(close)}
                      onChangeText={(val) =>
                        setClosingStock((p) => ({
                          ...p,
                          [item.id]: Math.max(0, parseInt(val || '0', 10) || 0),
                        }))
                      }
                      style={[
                        styles.bigQty,
                        {
                          color: colors.amber,
                          borderBottomWidth: 1,
                          borderColor: colors.border,
                          minWidth: 54,
                          textAlign: 'right',
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.btnGrid}>
                    <TouchableOpacity
                      style={[styles.adjBtn, styles.zeroBtn]}
                      onPress={() => {
                        triggerHaptic('light');
                        setClosingStock((p) => ({ ...p, [item.id]: 0 }));
                      }}
                    >
                      <Text style={[styles.adjText, { color: colors.text }]}>
                        0 ({hi ? 'सब बिका' : 'All Sold'})
                      </Text>
                    </TouchableOpacity>
                    {[-5, -1, +1, +5].map((d) => (
                      <TouchableOpacity
                        key={d}
                        style={[
                          styles.adjBtn,
                          d < 0 ? styles.adjMinus : styles.adjPlus,
                        ]}
                        onPress={() => adjStock(setClosingStock, item.id, d)}
                      >
                        <Text style={[styles.adjText, { color: colors.text }]}>
                          {d > 0 ? `+${d}` : d}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TouchableOpacity
                    style={styles.wastageBtn}
                    onPress={() => handleAddWastagePhoto(item.id)}
                  >
                    <Ionicons name="camera" size={14} color={colors.amber} />
                    <Text style={[styles.wastageText, { color: colors.amber }]}>
                      {hi
                        ? `खराब माल फोटो (${wastedQty})`
                        : `Wastage Photo (${wastedQty})`}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}

            {wastage.some((w) => w.photoUri) && (
              <View style={styles.photoStrip}>
                {wastage.map(
                  (w, idx) =>
                    w.photoUri && (
                      <Image
                        key={idx}
                        source={{ uri: w.photoUri }}
                        style={styles.thumb}
                      />
                    )
                )}
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.cyan }]}
              onPress={() => setStep('cash')}
            >
              <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                {hi
                  ? 'आगे बढ़ें → नकद और UPI गिनें'
                  : 'Next → Cash & UPI Count'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STEP 4: CASH NOTES, COUPONS, UPI & SUBMIT */}
        {step === 'cash' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.cyan }]}>
                {hi ? 'नोट गिनें (Tap / Edit)' : 'Cash Notes Counter'}
              </Text>
              <Text style={[styles.greenVal, { color: colors.green }]}>
                {hi ? 'नकद' : 'Cash'}: ₹{financials.cashTotalRs}
              </Text>
            </View>

            <View style={styles.notesGrid}>
              {NOTE_DENOMS.map((d) => (
                <View
                  key={d}
                  style={[
                    styles.noteCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.noteDenom, { color: colors.green }]}>
                    ₹{d}
                  </Text>
                  <TextInput
                    keyboardType="numeric"
                    value={String(notes[d] || 0)}
                    onChangeText={(val) =>
                      setNotes((p) => ({
                        ...p,
                        [d]: Math.max(0, parseInt(val || '0', 10) || 0),
                      }))
                    }
                    style={[
                      styles.noteInput,
                      { color: colors.text, borderColor: colors.border },
                    ]}
                  />
                  <Text style={[styles.noteCount, { color: colors.muted }]}>
                    = ₹{notes[d] * d}
                  </Text>
                  <View style={styles.noteBtns}>
                    <TouchableOpacity
                      style={[styles.noteAdj, styles.adjMinus]}
                      onPress={() => adjNote(d, -1)}
                    >
                      <Text style={[styles.adjText, { color: colors.text }]}>
                        -
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.noteAdj, styles.adjPlus]}
                      onPress={() => adjNote(d, 1)}
                    >
                      <Text style={[styles.adjText, { color: colors.text }]}>
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.inputRow}>
              <View style={styles.inputBox}>
                <Text style={[styles.inputLabel, { color: colors.muted }]}>
                  {hi ? 'खुल्ले सिक्के (Coins ₹)' : 'Coins (₹)'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  keyboardType="numeric"
                  value={String(coinsRs || '')}
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  onChangeText={(t) =>
                    setCoinsRs(Math.max(0, parseInt(t || '0', 10) || 0))
                  }
                />
              </View>
              <View style={styles.inputBox}>
                <Text style={[styles.inputLabel, { color: colors.muted }]}>
                  {hi
                    ? `Smartbox कुल (पिछला: ₹${prevBreaksUpiToday})`
                    : `Smartbox Total (Prev: ₹${prevBreaksUpiToday})`}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.cyan,
                      color: colors.text,
                    },
                  ]}
                  keyboardType="numeric"
                  value={String(smartboxTotalRs || '')}
                  placeholder={String(prevBreaksUpiToday)}
                  placeholderTextColor={colors.muted}
                  onChangeText={(t) => {
                    const tot = Math.max(0, parseInt(t || '0', 10) || 0);
                    setSmartboxTotalRs(tot);
                    setFloorUpiRs(Math.max(0, tot - prevBreaksUpiToday));
                  }}
                />
                <Text style={{ fontSize: 11, color: colors.cyan, fontWeight: '800', marginTop: 3 }}>
                  {hi ? 'इस ब्रेक का UPI:' : 'This Break UPI:'} max(0, ₹
                  {smartboxTotalRs} - ₹{prevBreaksUpiToday}) = ₹{floorUpiRs}
                </Text>
              </View>
            </View>

            <Text
              style={[styles.sectionTitle, { color: colors.cyan, marginTop: 14 }]}
            >
              {hi ? 'जार से निकले कूपन' : 'Coupons Collected'}
            </Text>
            <View style={styles.couponGrid}>
              {COUPON_DEFINITIONS.map((c) => (
                <View
                  key={c.id}
                  style={[
                    styles.couponCard,
                    { borderColor: c.colorHex, backgroundColor: c.bgHex },
                  ]}
                >
                  <Text style={[styles.couponTitle, { color: colors.text }]}>
                    {hi ? c.nameHi : c.nameEn}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 4 }}>
                    <TextInput
                      keyboardType="numeric"
                      value={String(coupons[c.id] || 0)}
                      onChangeText={(val) =>
                        setCoupons((p) => ({
                          ...p,
                          [c.id]: Math.max(0, parseInt(val || '0', 10) || 0),
                        }))
                      }
                      style={[
                        styles.noteInput,
                        { color: colors.text, borderColor: colors.border, minWidth: 42 },
                      ]}
                    />
                    <Text style={[styles.couponVal, { color: colors.amber, marginVertical: 0 }]}>
                      × ₹{c.valueRs} = ₹{coupons[c.id] * c.valueRs}
                    </Text>
                  </View>
                  <View style={styles.noteBtns}>
                    <TouchableOpacity
                      style={[styles.noteAdj, styles.adjMinus]}
                      onPress={() => adjCoupon(c.id, -1)}
                    >
                      <Text style={[styles.adjText, { color: colors.text }]}>
                        -
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.noteAdj, styles.adjPlus]}
                      onPress={() => adjCoupon(c.id, 1)}
                    >
                      <Text style={[styles.adjText, { color: colors.text }]}>
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={styles.sumCol}>
                <Text style={[styles.sumLbl, { color: colors.muted }]}>
                  {hi ? 'माल कीमत' : 'Expected'}
                </Text>
                <Text style={[styles.sumNum, { color: colors.amber }]}>
                  ₹{financials.expectedRs}
                </Text>
              </View>
              <View style={styles.sumCol}>
                <Text style={[styles.sumLbl, { color: colors.muted }]}>
                  {hi ? 'कुल जमा' : 'Actual'}
                </Text>
                <Text style={[styles.sumNum, { color: colors.green }]}>
                  ₹{financials.actualTotalRs}
                </Text>
              </View>
              <View style={styles.sumCol}>
                <Text style={[styles.sumLbl, { color: colors.muted }]}>
                  {hi ? 'अंतर' : 'Variance'}
                </Text>
                <Text
                  style={[
                    styles.sumNum,
                    {
                      color:
                        financials.varianceRs < -30
                          ? colors.red
                          : financials.varianceRs < 0
                          ? colors.amber
                          : colors.green,
                    },
                  ]}
                >
                  {financials.varianceRs >= 0 ? '+' : '-'}₹
                  {Math.abs(financials.varianceRs)}
                </Text>
              </View>
            </View>

            <View style={styles.finalBtns}>
              <TouchableOpacity
                style={[
                  styles.voiceBtn,
                  { backgroundColor: colors.card2, borderColor: colors.cyan },
                ]}
                onPress={handleVoiceReadback}
              >
                <Ionicons name="volume-high" size={16} color={colors.cyan} />
                <Text style={[styles.voiceBtnText, { color: colors.cyan }]}>
                  {hi ? 'हिसाब सुनें' : 'Voice'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { flex: 1.4, marginTop: 0, backgroundColor: colors.cyan },
                ]}
                onPress={handleSubmitClosing}
              >
                <Ionicons name="checkmark-circle" size={16} color={colors.bg} />
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                  {hi ? 'पक्का करें (Save)' : 'Submit Break'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Building Switcher Modal */}
      <Modal visible={bldgModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text, marginBottom: 10 }]}>
              {hi ? 'बिल्डिंग चुनें' : 'Select Building'}
            </Text>
            {buildings.map((b) => (
              <TouchableOpacity
                key={b.id}
                style={[
                  styles.itemCard,
                  {
                    backgroundColor:
                      b.id === activeBuildingId ? colors.cyan : colors.card2,
                    borderColor: colors.border,
                    marginBottom: 8,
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
              style={[
                styles.pillBtn,
                {
                  alignItems: 'center',
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  marginTop: 6,
                },
              ]}
              onPress={() => setBldgModalVisible(false)}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>
                {hi ? 'बंद करें' : 'Close'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Manager Unlock Modal */}
      <Modal visible={unlockModalVisible} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {hi ? 'मैनेजर पिन डालें' : 'Enter Manager PIN'}
            </Text>
            <Text style={[styles.modalSub, { color: colors.muted }]}>
              {hi
                ? 'ओपनिंग स्टॉक बदलने के लिए मैनेजर पिन ज़रूरी है।'
                : 'Manager PIN required to unlock opening stock.'}
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.card2,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              keyboardType="numeric"
              secureTextEntry
              maxLength={4}
              value={managerPinInput}
              onChangeText={setManagerPinInput}
              placeholder="PIN"
              placeholderTextColor={colors.muted}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[
                  styles.pillBtn,
                  {
                    flex: 1,
                    alignItems: 'center',
                    backgroundColor: colors.card2,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => setUnlockModalVisible(false)}
              >
                <Text style={[styles.pillText, { color: colors.text }]}>
                  {hi ? 'रद्द करें' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  {
                    flex: 1,
                    marginTop: 0,
                    padding: 12,
                    backgroundColor: colors.cyan,
                  },
                ]}
                onPress={handleManagerUnlock}
              >
                <Text style={[styles.primaryBtnText, { color: colors.bg }]}>
                  {hi ? 'अनलॉक करें' : 'Unlock'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {!!toastMsg && (
        <View style={[styles.toast, { backgroundColor: colors.green }]}>
          <Text style={[styles.toastText, { color: colors.bg }]}>
            {toastMsg}
          </Text>
        </View>
      )}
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
  topTitle: { fontSize: 15, fontWeight: '900' },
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
  breakStrip: { maxHeight: 46, marginTop: 8 },
  breakChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
  },
  breakChipText: { fontSize: 12, fontWeight: '700' },
  floorStrip: { maxHeight: 40, marginTop: 8 },
  miniFloor: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  miniFloorText: { fontSize: 12, fontWeight: '800' },
  tipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tipPillText: { fontSize: 11, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabText: { fontSize: 12, fontWeight: '800' },
  body: { flex: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 14, fontWeight: '900', marginBottom: 10 },
  greenVal: { fontSize: 15, fontWeight: '900' },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245,158,11,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  lockBadgeText: { fontSize: 11, fontWeight: '800' },
  itemCard: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemHi: { fontSize: 16, fontWeight: '900' },
  itemSub: { fontSize: 12, marginTop: 2 },
  bigQty: { fontSize: 26, fontWeight: '900' },
  btnGrid: { flexDirection: 'row', gap: 6, marginTop: 10 },
  adjBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjPlus: { backgroundColor: 'rgba(34,197,94,0.2)' },
  adjMinus: { backgroundColor: 'rgba(239,68,68,0.2)' },
  zeroBtn: { flex: 1.5, backgroundColor: 'rgba(34,211,238,0.18)' },
  adjText: { fontSize: 14, fontWeight: '900' },
  wastageBtn: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 8,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(245,158,11,0.12)',
    alignItems: 'center',
  },
  wastageText: { fontSize: 12, fontWeight: '800' },
  photoStrip: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  thumb: { width: 64, height: 64, borderRadius: 10 },
  primaryBtn: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    borderRadius: 14,
    padding: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '900' },
  ruleBanner: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
  ruleTitle: { fontSize: 14, fontWeight: '900', marginBottom: 6 },
  ruleText: { fontSize: 13, lineHeight: 20 },
  refillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  refillCard: {
    width: '48%',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  refillName: { fontSize: 14, fontWeight: '800' },
  refillTag: { fontSize: 12, fontWeight: '900' },
  notesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  noteCard: {
    width: '31.5%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  noteDenom: { fontSize: 18, fontWeight: '900' },
  noteInput: {
    fontSize: 15,
    fontWeight: '900',
    borderBottomWidth: 1,
    minWidth: 40,
    textAlign: 'center',
    marginVertical: 2,
  },
  noteCount: { fontSize: 11, marginBottom: 4 },
  noteBtns: { flexDirection: 'row', gap: 6, width: '100%' },
  noteAdj: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  inputRow: { flexDirection: 'row', gap: 10 },
  inputBox: { flex: 1 },
  inputLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 11, fontSize: 16, fontWeight: '800' },
  couponGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  couponCard: { width: '48.5%', borderWidth: 1.5, borderRadius: 12, padding: 10 },
  couponTitle: { fontSize: 12, fontWeight: '800' },
  couponVal: { fontSize: 13, fontWeight: '900', marginVertical: 4 },
  summaryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  sumCol: { alignItems: 'center', flex: 1 },
  sumLbl: { fontSize: 11, fontWeight: '700' },
  sumNum: { fontSize: 19, fontWeight: '900', marginTop: 3 },
  finalBtns: { flexDirection: 'row', gap: 10 },
  voiceBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 15,
    alignItems: 'center',
  },
  voiceBtnText: { fontSize: 14, fontWeight: '900' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { borderRadius: 16, borderWidth: 1, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '900' },
  modalSub: { fontSize: 12, marginTop: 4, marginBottom: 12 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  toast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 99,
  },
  toastText: { fontWeight: '900', fontSize: 13 },
});
