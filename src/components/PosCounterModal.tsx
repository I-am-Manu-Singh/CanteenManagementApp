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
import { useCanteen } from '../store/canteenStore';
import type { FloorId } from '../types/canteen';

interface Props {
  visible: boolean;
  onClose: () => void;
  floorId?: FloorId;
}

export const PosCounterModal: React.FC<Props> = ({
  visible,
  onClose,
  floorId = 'basement',
}) => {
  const { colors, menuItems, floors, currentUser, adminSaveBreakCollection } =
    useCanteen();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payMode, setPayMode] = useState<'cash' | 'upi' | 'coupon'>('cash');
  const [customerName, setCustomerName] = useState('');
  const [selectedFloor, setSelectedFloor] = useState<FloorId>(floorId);

  const activeItems = useMemo(
    () => menuItems.filter((m) => m.isActive),
    [menuItems]
  );

  const totalRs = useMemo(
    () =>
      activeItems.reduce(
        (sum, m) => sum + (cart[m.id] ?? 0) * m.price,
        0
      ),
    [activeItems, cart]
  );

  const cartLines = useMemo(
    () =>
      activeItems
        .filter((m) => (cart[m.id] ?? 0) > 0)
        .map((m) => ({
          ...m,
          qty: cart[m.id] ?? 0,
          lineTotal: (cart[m.id] ?? 0) * m.price,
        })),
    [activeItems, cart]
  );

  const buildReceiptHtml = () => {
    const now = new Date();
    const rows = cartLines
      .map(
        (l) =>
          `<tr><td>${l.nameEn}</td><td style="text-align:center">${l.qty}</td><td style="text-align:right">₹${l.lineTotal}</td></tr>`
      )
      .join('');
    return `
      <html>
        <body style="font-family: sans-serif; padding: 16px; max-width: 320px;">
          <h2 style="margin:0;text-align:center;">CareerWill Kota Canteen</h2>
          <p style="margin:4px 0;text-align:center;font-size:12px;">24x7 POS Counter Receipt</p>
          <hr/>
          <p style="font-size:12px;margin:2px 0;">Date: ${now.toLocaleDateString()} ${now.toLocaleTimeString()}</p>
          <p style="font-size:12px;margin:2px 0;">Floor: ${selectedFloor.toUpperCase()} | Staff: ${currentUser?.nameEn ?? 'Counter'}</p>
          ${customerName ? `<p style="font-size:12px;margin:2px 0;">Customer: ${customerName}</p>` : ''}
          <p style="font-size:12px;margin:2px 0;">Payment: <b>${payMode.toUpperCase()}</b></p>
          <hr/>
          <table style="width:100%;font-size:12px;border-collapse:collapse;">
            <thead><tr><th align="left">Item</th><th>Qty</th><th align="right">Amt</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <hr/>
          <h3 style="text-align:right;margin:6px 0;">Total: ₹${totalRs}</h3>
          <p style="text-align:center;font-size:11px;margin-top:12px;">Thank you!</p>
        </body>
      </html>
    `;
  };

  const handleCompleteSale = async (action: 'print' | 'pdf') => {
    if (totalRs <= 0) {
      Alert.alert('Empty Cart', 'Add at least one item.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    adminSaveBreakCollection({
      date: today,
      breakId: 'POS_24X7',
      floorId: selectedFloor,
      staffId: currentUser?.id ?? 'manager',
      cashTotalRs: payMode === 'cash' ? totalRs : 0,
      floorUpiRs: payMode === 'upi' ? totalRs : 0,
      couponsTotalRs: payMode === 'coupon' ? totalRs : 0,
      expectedRs: totalRs,
      managerNote: `POS 24x7 (${payMode.toUpperCase()})${customerName ? ` - ${customerName}` : ''}`,
    });

    const html = buildReceiptHtml();
    try {
      if (action === 'print') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Save / Share POS Receipt PDF',
          });
        } else {
          Alert.alert('PDF Saved', `Saved to: ${uri}`);
        }
      }
      setCart({});
      setCustomerName('');
    } catch (e: any) {
      Alert.alert('Receipt Error', e?.message ?? 'Could not generate receipt');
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="cart-outline" size={20} color={colors.green} />
              <Text style={{ color: colors.green, fontSize: 15, fontWeight: '900' }}>
                24×7 POS Counter Sale
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginVertical: 8 }}
            contentContainerStyle={{ gap: 6 }}
          >
            {floors.map((fl) => (
              <TouchableOpacity
                key={fl.id}
                style={[
                  styles.chip,
                  { backgroundColor: colors.card2, borderColor: colors.border },
                  selectedFloor === fl.id && {
                    backgroundColor: colors.cyan,
                    borderColor: colors.cyan,
                  },
                ]}
                onPress={() => setSelectedFloor(fl.id)}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: selectedFloor === fl.id ? colors.bg : colors.text,
                  }}
                >
                  {fl.shortLabel}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView style={{ maxHeight: 240 }}>
            {activeItems.map((m) => {
              const q = cart[m.id] ?? 0;
              return (
                <View
                  key={m.id}
                  style={[
                    styles.itemRow,
                    { borderColor: colors.border, backgroundColor: colors.card2 },
                  ]}
                >
                  <Text style={{ flex: 1, color: colors.text, fontWeight: '800', fontSize: 12 }}>
                    {m.nameEn} (₹{m.price})
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.qtyBtn, { backgroundColor: colors.card }]}
                      onPress={() =>
                        setCart((p) => ({ ...p, [m.id]: Math.max(0, q - 1) }))
                      }
                    >
                      <Text style={{ color: colors.text, fontWeight: '900' }}>-</Text>
                    </TouchableOpacity>
                    <Text style={{ color: colors.text, fontWeight: '900', minWidth: 18, textAlign: 'center' }}>
                      {q}
                    </Text>
                    <TouchableOpacity
                      style={[styles.qtyBtn, { backgroundColor: colors.green }]}
                      onPress={() => setCart((p) => ({ ...p, [m.id]: q + 1 }))}
                    >
                      <Text style={{ color: colors.bg, fontWeight: '900' }}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <TextInput
            value={customerName}
            onChangeText={setCustomerName}
            placeholder="Customer / Student Name (optional)"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.card2,
                marginTop: 8,
              },
            ]}
          />

          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
            {(['cash', 'upi', 'coupon'] as const).map((pm) => (
              <TouchableOpacity
                key={pm}
                style={[
                  styles.chip,
                  { flex: 1, alignItems: 'center', backgroundColor: colors.card2, borderColor: colors.border },
                  payMode === pm && { backgroundColor: colors.amber, borderColor: colors.amber },
                ]}
                onPress={() => setPayMode(pm)}
              >
                <Text style={{ fontSize: 11, fontWeight: '900', color: payMode === pm ? colors.bg : colors.text }}>
                  {pm.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ color: colors.cyan, fontSize: 16, fontWeight: '900', textAlign: 'right', marginTop: 8 }}>
            Total: ₹{totalRs}
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: colors.cyan }]}
              onPress={() => handleCompleteSale('print')}
            >
              <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                Print Receipt
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: colors.green }]}
              onPress={() => handleCompleteSale('pdf')}
            >
              <Text style={{ color: colors.bg, fontWeight: '900', fontSize: 12 }}>
                Save PDF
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
    maxWidth: 440,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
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

