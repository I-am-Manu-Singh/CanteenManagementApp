import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCanteen } from '../store/canteenStore';
import type { CouponValidationResult, FloorId } from '../types/canteen';

interface Props {
  visible: boolean;
  onClose: () => void;
  floorId?: FloorId;
}

export const CouponScannerModal: React.FC<Props> = ({
  visible,
  onClose,
  floorId = 'basement',
}) => {
  const { colors, validateAndRedeemCoupon, couponBatches, redeemedCouponLogs } =
    useCanteen();
  const [codeInput, setCodeInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState<CouponValidationResult | null>(null);
  const [redeemedMsg, setRedeemedMsg] = useState('');

  const parseSerial = (raw: string): number => {
    const cleaned = raw.replace(/[^0-9]/g, '');
    return parseInt(cleaned || '0', 10) || 0;
  };

  const handleCheck = () => {
    setRedeemedMsg('');
    const serial = parseSerial(codeInput);
    if (!serial) {
      setResult({ valid: false, reason: 'NOT_FOUND', message: 'Enter a valid coupon serial number.' });
      return;
    }
    const res = validateAndRedeemCoupon(serial, floorId, false);
    setResult(res);
  };

  const handleRedeem = () => {
    const serial = parseSerial(codeInput);
    if (!serial) return;
    const res = validateAndRedeemCoupon(serial, floorId, true);
    setResult(res);
    if (res.valid) {
      setRedeemedMsg(`Coupon #${serial} marked USED & synced!`);
    }
  };

  const serialNum = parseSerial(codeInput);
  const matchedBatch = couponBatches.find(
    (b) =>
      serialNum >= (b.serialStart ?? 0) &&
      serialNum <= (b.serialEnd ?? 0)
  );
  const usedLog = redeemedCouponLogs.find((l) => l.serial === serialNum);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="qr-code-outline" size={20} color={colors.cyan} />
              <Text style={[styles.title, { color: colors.cyan }]}>
                Quick Coupon Scan &amp; Verify
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 8 }}>
            Scan QR/Barcode or enter Coupon Serial # to check active status, owner/batch, and redeem.
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <TextInput
              value={codeInput}
              onChangeText={setCodeInput}
              keyboardType="numeric"
              placeholder="Serial # (e.g. 1001)"
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                {
                  flex: 1,
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.card2,
                },
              ]}
            />
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.amber }]}
              onPress={async () => {
                if (!permission?.granted) {
                  const res = await requestPermission();
                  if (!res.granted) return;
                }
                setCameraActive((v) => !v);
              }}
            >
              <Ionicons name="camera-outline" size={18} color={colors.bg} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.cyan }]}
              onPress={handleCheck}
            >
              <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                Check
              </Text>
            </TouchableOpacity>
          </View>

          {cameraActive && permission?.granted && (
            <View style={{ height: 180, borderRadius: 10, overflow: 'hidden', marginBottom: 10 }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                onBarcodeScanned={({ data }) => {
                  setCameraActive(false);
                  setCodeInput(data);
                  const serial = parseSerial(data);
                  if (serial) {
                    setResult(validateAndRedeemCoupon(serial, floorId, false));
                  }
                }}
              />
            </View>
          )}

          {result && (
            <View
              style={[
                styles.resultBox,
                {
                  backgroundColor: colors.card2,
                  borderColor: result.valid ? colors.green : colors.red,
                },
              ]}
            >
              <Text
                style={{
                  color: result.valid ? colors.green : colors.red,
                  fontWeight: '900',
                  fontSize: 13,
                }}
              >
                {result.valid ? '● UNUSED & ACTIVE' : '✕ INVALID / ALREADY USED'}
              </Text>
              {result.reason ? (
                <Text style={{ color: colors.text, fontSize: 12, marginTop: 4 }}>
                  {result.reason}
                </Text>
              ) : null}
              {matchedBatch && (
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                  Owner/Batch: {matchedBatch.bundleName} • {matchedBatch.cycleLabel} • {matchedBatch.date}
                </Text>
              )}
              {usedLog && (
                <Text style={{ color: colors.amber, fontSize: 11, marginTop: 4 }}>
                  Used on {usedLog.date} at {usedLog.redeemedAt} by {usedLog.staffName}
                </Text>
              )}
            </View>
          )}

          {!!redeemedMsg && (
            <Text style={{ color: colors.green, fontWeight: '900', fontSize: 12, marginTop: 8 }}>
              {redeemedMsg}
            </Text>
          )}

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {result?.valid && (
              <TouchableOpacity
                style={[styles.btn, { flex: 1, backgroundColor: colors.green }]}
                onPress={handleRedeem}
              >
                <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                  Mark Used &amp; Sync
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.btn, { flex: 1, backgroundColor: colors.card2 }]}
              onPress={onClose}
            >
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                Close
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
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 15, fontWeight: '900' },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
  },
  btn: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
});
