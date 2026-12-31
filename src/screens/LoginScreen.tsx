import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCanteen } from '../store/canteenStore';
import { FloorId, StaffMember } from '../types/canteen';
import { formatBreakCountdown } from '../utils/reconciliation';
import { speakHindi, triggerHaptic } from '../utils/speech';
import { CouponScannerModal } from '../components/CouponScannerModal';
import { PosCounterModal } from '../components/PosCounterModal';

const ADMIN_CODE = '23646';

export const LoginScreen: React.FC = () => {
  const {
    loginStaff,
    loginWithAdminCode,
    staffMembers,
    floors,
    breakSlots,
    colors,
    themeMode,
    toggleTheme,
    language,
    setLanguage,
  } = useCanteen();
  const hi = language === 'hi';
  const [scannerOpen, setScannerOpen] = useState(false);
  const [posOpen, setPosOpen] = useState(false);

  const visibleStaff = useMemo(
    () => staffMembers.filter((s) => s.role !== 'manager'),
    [staffMembers]
  );

  const fallbackStaff = visibleStaff[0] ?? staffMembers[0] ?? null;

  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(fallbackStaff);
  const [selectedFloor, setSelectedFloor] = useState<FloorId>(
    (fallbackStaff?.defaultFloor ?? floors[0]?.id ?? 'ground') as FloorId
  );
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [floorModalVisible, setFloorModalVisible] = useState(false);

  useEffect(() => {
    if (!selectedStaff && fallbackStaff) {
      setSelectedStaff(fallbackStaff);
      setSelectedFloor(fallbackStaff.defaultFloor);
    }
  }, [selectedStaff, fallbackStaff]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const countdownInfo = useMemo(
    () => formatBreakCountdown(breakSlots, now, hi),
    [breakSlots, now, hi]
  );

  const activeStaffName = selectedStaff
    ? hi
      ? selectedStaff.nameHi
      : selectedStaff.nameEn
    : hi
    ? 'एडमिन / स्टाफ'
    : 'Admin / Staff';

  const handleSelectStaff = (staff: StaffMember) => {
    triggerHaptic('light');
    setSelectedStaff(staff);
    setSelectedFloor(staff.defaultFloor);
    setPin('');
    setErrorMsg('');
    setFloorModalVisible(true);
    if (hi) {
      speakHindi(`नमस्ते ${staff.nameHi}। अपना पिन नंबर डालें।`);
    }
  };

  const handleDigit = (d: string) => {
    triggerHaptic('light');
    setErrorMsg('');
    if (pin.length >= 5) return;
    const next = pin + d;
    setPin(next);

    if (next === ADMIN_CODE) {
      if (loginWithAdminCode(next)) {
        triggerHaptic('success');
        setPin('');
        return;
      }
    }

    if (next.length === 4 && !ADMIN_CODE.startsWith(next)) {
      if (!selectedStaff) {
        triggerHaptic('warning');
        setErrorMsg(hi ? 'पहले स्टाफ चुनें' : 'Please select a staff member first');
        setPin('');
        return;
      }
      const ok = loginStaff(selectedStaff.id, selectedFloor, next);
      if (!ok) {
        triggerHaptic('warning');
        setErrorMsg(hi ? 'गलत पिन! फिर से कोशिश करें' : 'Wrong PIN! Please try again');
        if (hi) speakHindi('गलत पिन। कृपया फिर से डालें।');
        setPin('');
      } else {
        triggerHaptic('success');
        setPin('');
      }
    } else if (next.length === 5) {
      triggerHaptic('warning');
      setErrorMsg(hi ? 'गलत पिन! फिर से कोशिश करें' : 'Wrong PIN! Please try again');
      setPin('');
    }
  };

  const handleBackspace = () => {
    triggerHaptic('light');
    setPin((p) => p.slice(0, -1));
    setErrorMsg('');
  };

  const showFifthDot = pin.length === 5 || ADMIN_CODE.startsWith(pin) && pin.length === 4;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.header, styles.headerRow]}>
        {/* Left: Language Switcher */}
        <TouchableOpacity
          style={[
            styles.floorChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          onPress={() => setLanguage(hi ? 'en' : 'hi')}
        >
          <Ionicons name="language" size={14} color={colors.cyan} />
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
            {hi ? 'EN' : 'हिंदी'}
          </Text>
        </TouchableOpacity>

        {/* Center: Brand Info & Countdown */}
        <View style={styles.centerContent}>
          <View
            style={[
              styles.brandBadge,
              { backgroundColor: 'rgba(34,211,238,0.14)', borderColor: colors.cyan },
            ]}
          >
            <Ionicons name="restaurant" size={22} color={colors.cyan} />
          </View>
          <Text
            style={[styles.brand, { color: colors.text, textAlign: 'center' }]}
            numberOfLines={1}
          >
            {hi ? 'करियरविल कोटा कैंटीन' : 'CareerWill Kota Canteen'}
          </Text>
          <Text
            style={[styles.sub, { color: colors.muted, textAlign: 'center' }]}
            numberOfLines={1}
          >
            {hi ? 'अपना नाम चुनें और पिन डालें' : 'Select Staff & Enter PIN'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TouchableOpacity
              style={[
                styles.floorChip,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.cyan,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                },
              ]}
              onPress={() => setScannerOpen(true)}
            >
              <Ionicons name="qr-code-outline" size={14} color={colors.cyan} />
              <Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '900' }}>
                {hi ? 'कूपन स्कैन करें' : 'Scan Coupon'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.floorChip,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.green,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                },
              ]}
              onPress={() => setPosOpen(true)}
            >
              <Ionicons name="cart-outline" size={14} color={colors.green} />
              <Text style={{ color: colors.green, fontSize: 12, fontWeight: '900' }}>
                24×7 POS
              </Text>
            </TouchableOpacity>
          </View>
          <CouponScannerModal
            visible={scannerOpen}
            onClose={() => setScannerOpen(false)}
          />
          <PosCounterModal
            visible={posOpen}
            onClose={() => setPosOpen(false)}
          />
          <View
            style={[
              styles.floorChip,
              {
                marginTop: 6,
                backgroundColor: colors.card,
                borderColor: countdownInfo.isLive ? colors.green : colors.amber,
              },
            ]}
          >
            <Ionicons
              name="timer"
              size={14}
              color={countdownInfo.isLive ? colors.green : colors.amber}
            />
            <Text
              style={{
                fontSize: 11,
                fontWeight: '900',
                color: countdownInfo.isLive ? colors.green : colors.amber,
              }}
            >
              {countdownInfo.label} • {countdownInfo.countdown}
            </Text>
          </View>
        </View>

        {/* Right End: Theme Switcher */}
        <TouchableOpacity
          style={[
            styles.floorChip,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          onPress={toggleTheme}
        >
          <Ionicons
            name={themeMode === 'dark' ? 'sunny' : 'moon'}
            size={14}
            color={colors.amber}
          />
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionLabel, { color: colors.cyan }]}>
        {hi ? '1. स्टाफ चुनें' : '1. Select Staff'}
      </Text>
      {visibleStaff.length === 0 ? (
        <View
          style={[
            styles.pinBox,
            { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 14 },
          ]}
        >
          <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
            {hi
              ? 'कोई स्टाफ नहीं जोड़ा गया है। एडमिन कोड डालकर स्टाफ जोड़ें।'
              : 'No staff added yet. Enter Admin code to configure staff.'}
          </Text>
        </View>
      ) : (
        <View style={styles.staffGrid}>
          {visibleStaff.map((staff) => {
            const active = selectedStaff?.id === staff.id;
            return (
              <TouchableOpacity
                key={staff.id}
                style={[
                  styles.staffCard,
                  {
                    backgroundColor: active ? 'rgba(34,211,238,0.12)' : colors.card,
                    borderColor: active ? colors.cyan : colors.border,
                  },
                ]}
                onPress={() => handleSelectStaff(staff)}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.avatarCircle,
                    {
                      backgroundColor: active ? colors.cyan : colors.card2,
                    },
                  ]}
                >
                  <Ionicons
                    name={(staff.avatarEmoji as any) || 'person'}
                    size={22}
                    color={active ? colors.bg : colors.text}
                  />
                </View>
                <Text
                  style={[styles.staffName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {hi ? staff.nameHi : staff.nameEn}
                </Text>
                <Text style={[styles.staffRole, { color: colors.muted }]}>
                  {staff.role.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <Modal
        visible={floorModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFloorModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setFloorModalVisible(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text
                  style={[styles.sectionLabel, { color: colors.cyan, marginBottom: 2 }]}
                >
                  {hi ? '2. फ़्लोर चुनें' : '2. Select Floor'}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {activeStaffName}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setFloorModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={styles.floorRow}>
              {floors.map((fl) => {
                const active = selectedFloor === fl.id;
                return (
                  <TouchableOpacity
                    key={fl.id}
                    style={[
                      styles.floorChip,
                      {
                        backgroundColor: active ? fl.color : colors.card,
                        borderColor: active ? fl.color : colors.border,
                      },
                    ]}
                    onPress={() => {
                      triggerHaptic('light');
                      setSelectedFloor(fl.id);
                      setFloorModalVisible(false);
                    }}
                  >
                    <Ionicons
                      name="layers"
                      size={14}
                      color={active ? colors.bg : fl.color}
                    />
                    <Text
                      style={[
                        styles.floorText,
                        { color: active ? colors.bg : colors.text },
                        active && { fontWeight: '900' },
                      ]}
                    >
                      {fl.shortLabel} • {(hi ? fl.nameHi : fl.nameEn).split(' ')[0]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <View
        style={[
          styles.pinBox,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.pinPrompt, { color: colors.text }]}>
          {activeStaffName} — {hi ? 'पिन डालें' : 'Enter PIN'}
        </Text>
        <View style={styles.dotsRow}>
          {Array.from({ length: showFifthDot ? 5 : 4 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { borderColor: colors.muted },
                pin.length > i && {
                  backgroundColor: colors.cyan,
                  borderColor: colors.cyan,
                },
              ]}
            />
          ))}
        </View>
        {!!errorMsg && (
          <Text style={[styles.errorText, { color: colors.red }]}>
            {errorMsg}
          </Text>
        )}

        <View style={styles.keypad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'VOICE', '0', 'DEL'].map(
            (key) => (
              <TouchableOpacity
                key={key}
                style={[
                  styles.keyBtn,
                  {
                    backgroundColor:
                      key === 'DEL'
                        ? 'rgba(239,68,68,0.16)'
                        : key === 'VOICE'
                        ? 'rgba(34,211,238,0.14)'
                        : colors.card2,
                    borderColor:
                      key === 'DEL'
                        ? 'rgba(239,68,68,0.4)'
                        : key === 'VOICE'
                        ? 'rgba(34,211,238,0.4)'
                        : colors.border,
                  },
                ]}
                onPress={() => {
                  if (key === 'DEL') handleBackspace();
                  else if (key === 'VOICE') {
                    if (hi) {
                      speakHindi(`${activeStaffName}, अपना पिन डालें।`);
                    }
                  } else handleDigit(key);
                }}
              >
                {key === 'VOICE' ? (
                  <Ionicons name="volume-high" size={24} color={colors.cyan} />
                ) : key === 'DEL' ? (
                  <Ionicons name="backspace" size={24} color={colors.red} />
                ) : (
                  <Text style={[styles.keyText, { color: colors.text }]}>
                    {key}
                  </Text>
                )}
              </TouchableOpacity>
            )
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 18, marginTop: 8 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  brand: { fontSize: 22, fontWeight: '900' },
  sub: { fontSize: 13, marginTop: 4 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 10,
    marginTop: 6,
  },
  staffGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 8,
    marginBottom: 16,
  },
  staffCard: {
    width: '23%',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  staffName: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  staffRole: { fontSize: 9, marginTop: 2, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  floorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  floorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  floorText: { fontSize: 13, fontWeight: '700' },
  pinBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  pinPrompt: { fontSize: 14, fontWeight: '800' },
  dotsRow: { flexDirection: 'row', gap: 14, marginVertical: 14 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  errorText: { fontSize: 13, fontWeight: '700', marginBottom: 10 },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    maxWidth: 300,
  },
  keyBtn: {
    width: 84,
    height: 58,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyText: { fontSize: 22, fontWeight: '800' },
});