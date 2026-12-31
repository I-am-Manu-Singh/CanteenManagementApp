import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCanteen } from '../store/canteenStore';
import { CouponValidationResult } from '../types/canteen';

export const CouponValidatorSection: React.FC = () => {
  const {
    colors,
    activeFloor,
    activeCouponCycle,
    redeemedCouponLogs,
    validateAndRedeemCoupon,
  } = useCanteen();

  const [serialInput, setSerialInput] = useState('');
  const [lastResult, setLastResult] = useState<CouponValidationResult | null>(
    null
  );
  const [fullscreen, setFullscreen] = useState(false);

  const handleCheck = (redeem: boolean) => {
    const num = parseInt(serialInput.trim(), 10);
    const res = validateAndRedeemCoupon(num, activeFloor, redeem);
    setLastResult(res);
    if (res.valid && redeem) setSerialInput('');
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.rowBetween}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="qr-code" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Coupon # Validator ({activeCouponCycle})
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.fsBtn, { backgroundColor: colors.card2 }]}
          onPress={() => setFullscreen(true)}
        >
          <Ionicons name="expand" size={14} color={colors.cyan} />
          <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>
            Fullscreen
          </Text>
        </TouchableOpacity>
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
          keyboardType="numeric"
          placeholder="Enter Serial # (e.g. 1001)"
          placeholderTextColor={colors.muted}
          value={serialInput}
          onChangeText={setSerialInput}
        />
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.cyan }]}
          onPress={() => handleCheck(false)}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>Check</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.green }]}
          onPress={() => handleCheck(true)}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>Redeem</Text>
        </TouchableOpacity>
      </View>

      {lastResult && (
        <View
          style={[
            styles.resultBox,
            {
              borderColor: lastResult.valid ? colors.green : colors.red,
              backgroundColor: lastResult.valid
                ? 'rgba(34,197,94,0.12)'
                : 'rgba(239,68,68,0.14)',
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons
              name={lastResult.valid ? 'checkmark-circle' : 'alert-circle'}
              size={18}
              color={lastResult.valid ? colors.green : colors.red}
            />
            <Text
              style={{
                flex: 1,
                fontWeight: '900',
                fontSize: 13,
                color: lastResult.valid ? colors.green : colors.red,
              }}
            >
              {lastResult.message}
            </Text>
          </View>
        </View>
      )}

      <Text style={[styles.subTitle, { color: colors.muted }]}>
        Recent Redeemed History ({redeemedCouponLogs.length})
      </Text>
      {redeemedCouponLogs.slice(0, 5).map((log, i) => (
        <Text key={i} style={[styles.histText, { color: colors.text }]}>
          • #{log.serial} • {log.floorId} • {log.redeemedAt} ({log.staffName})
        </Text>
      ))}

      {/* Fullscreen Quick Scanner / Check Modal */}
      <Modal visible={fullscreen} animationType="slide">
        <View style={[styles.fsRoot, { backgroundColor: colors.bg }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.fsTitle, { color: colors.text }]}>
              Quick Coupon Check
            </Text>
            <TouchableOpacity onPress={() => setFullscreen(false)}>
              <Ionicons name="close-circle" size={30} color={colors.red} />
            </TouchableOpacity>
          </View>

          <Text style={{ color: colors.muted, marginBottom: 16 }}>
            Active Cycle: {activeCouponCycle} • Floor: {activeFloor}
          </Text>

          <TextInput
            style={[
              styles.fsInput,
              {
                backgroundColor: colors.card,
                borderColor: colors.cyan,
                color: colors.text,
              },
            ]}
            keyboardType="numeric"
            placeholder="Serial #"
            placeholderTextColor={colors.muted}
            value={serialInput}
            onChangeText={setSerialInput}
          />

          <View style={[styles.rowGap, { marginTop: 14 }]}>
            <TouchableOpacity
              style={[styles.fsAction, { backgroundColor: colors.cyan }]}
              onPress={() => handleCheck(false)}
            >
              <Ionicons name="search" size={20} color={colors.bg} />
              <Text style={[styles.fsActionText, { color: colors.bg }]}>
                Check Only
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.fsAction, { backgroundColor: colors.green }]}
              onPress={() => handleCheck(true)}
            >
              <Ionicons name="checkmark-done" size={20} color={colors.bg} />
              <Text style={[styles.fsActionText, { color: colors.bg }]}>
                Verify &amp; Redeem
              </Text>
            </TouchableOpacity>
          </View>

          {lastResult && (
            <View
              style={[
                styles.fsBanner,
                {
                  backgroundColor: lastResult.valid
                    ? 'rgba(34,197,94,0.16)'
                    : 'rgba(239,68,68,0.18)',
                  borderColor: lastResult.valid ? colors.green : colors.red,
                },
              ]}
            >
              <Ionicons
                name={lastResult.valid ? 'shield-checkmark' : 'warning'}
                size={42}
                color={lastResult.valid ? colors.green : colors.red}
              />
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '900',
                  textAlign: 'center',
                  color: lastResult.valid ? colors.green : colors.red,
                }}
              >
                {lastResult.message}
              </Text>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  cardTitle: { fontSize: 13, fontWeight: '900' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, fontWeight: '800' },
  btn: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: 8 },
  btnText: { fontSize: 12, fontWeight: '900' },
  resultBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  subTitle: { fontSize: 11, fontWeight: '800', marginTop: 12, marginBottom: 4 },
  histText: { fontSize: 11, marginTop: 2 },
  fsRoot: { flex: 1, padding: 20, paddingTop: 48 },
  fsTitle: { fontSize: 22, fontWeight: '900' },
  fsInput: {
    borderWidth: 2,
    borderRadius: 14,
    padding: 18,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  fsAction: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  fsActionText: { fontSize: 15, fontWeight: '900' },
  fsBanner: {
    marginTop: 24,
    padding: 24,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    gap: 10,
  },
});
