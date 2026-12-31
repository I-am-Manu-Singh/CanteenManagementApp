import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCanteen } from '../store/canteenStore';

interface DatePickerProps {
  visible: boolean;
  value: string; // YYYY-MM-DD
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

export const DatePickerModal: React.FC<DatePickerProps> = ({
  visible,
  value,
  onSelect,
  onClose,
}) => {
  const { colors } = useCanteen();
  const baseDate = value ? new Date(value) : new Date();
  const [year, setYear] = useState(
    isNaN(baseDate.getTime()) ? new Date().getFullYear() : baseDate.getFullYear()
  );
  const [month, setMonth] = useState(
    isNaN(baseDate.getTime())
      ? new Date().getMonth() + 1
      : baseDate.getMonth() + 1
  );
  const [day, setDay] = useState(
    isNaN(baseDate.getTime()) ? new Date().getDate() : baseDate.getDate()
  );

  const fmt = (n: number) => String(n).padStart(2, '0');
  const setQuick = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    onSelect(d.toISOString().slice(0, 10));
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.cyan }]}>
            Select Date
          </Text>
          <View style={styles.quickRow}>
            {[
              { lbl: 'Yesterday', off: -1 },
              { lbl: 'Today', off: 0 },
              { lbl: 'Tomorrow', off: 1 },
            ].map((q) => (
              <TouchableOpacity
                key={q.lbl}
                style={[styles.quickBtn, { backgroundColor: colors.card2 }]}
                onPress={() => setQuick(q.off)}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                  {q.lbl}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.stepperRow}>
            {[
              {
                lbl: 'Day',
                val: fmt(day),
                inc: () => setDay((d) => (d >= 31 ? 1 : d + 1)),
                dec: () => setDay((d) => (d <= 1 ? 31 : d - 1)),
              },
              {
                lbl: 'Month',
                val: fmt(month),
                inc: () => setMonth((m) => (m >= 12 ? 1 : m + 1)),
                dec: () => setMonth((m) => (m <= 1 ? 12 : m - 1)),
              },
              {
                lbl: 'Year',
                val: String(year),
                inc: () => setYear((y) => y + 1),
                dec: () => setYear((y) => y - 1),
              },
            ].map((col) => (
              <View key={col.lbl} style={styles.stepCol}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{col.lbl}</Text>
                <TouchableOpacity onPress={col.inc} style={styles.arrowBtn}>
                  <Ionicons name="chevron-up" size={20} color={colors.cyan} />
                </TouchableOpacity>
                <Text style={[styles.stepVal, { color: colors.text }]}>
                  {col.val}
                </Text>
                <TouchableOpacity onPress={col.dec} style={styles.arrowBtn}>
                  <Ionicons name="chevron-down" size={20} color={colors.cyan} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={onClose}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.cyan }]}
              onPress={() => {
                onSelect(`${year}-${fmt(month)}-${fmt(day)}`);
                onClose();
              }}
            >
              <Text style={{ color: colors.bg, fontWeight: '900' }}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

interface TimePickerProps {
  visible: boolean;
  value: string; // HH:mm
  onSelect: (timeStr: string) => void;
  onClose: () => void;
}

export const TimePickerModal: React.FC<TimePickerProps> = ({
  visible,
  value,
  onSelect,
  onClose,
}) => {
  const { colors } = useCanteen();
  const [hInit, mInit] = (value || '08:00').split(':').map((x) => parseInt(x, 10) || 0);
  const [hour, setHour] = useState(hInit);
  const [minute, setMinute] = useState(mInit);
  const fmt = (n: number) => String(n).padStart(2, '0');

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.cyan }]}>
            Select Time (24h)
          </Text>
          <View style={styles.stepperRow}>
            {[
              {
                lbl: 'Hour',
                val: fmt(hour),
                inc: () => setHour((h) => (h >= 23 ? 0 : h + 1)),
                dec: () => setHour((h) => (h <= 0 ? 23 : h - 1)),
              },
              {
                lbl: 'Minute',
                val: fmt(minute),
                inc: () => setMinute((m) => (m >= 55 ? 0 : m + 5)),
                dec: () => setMinute((m) => (m <= 0 ? 55 : m - 5)),
              },
            ].map((col) => (
              <View key={col.lbl} style={styles.stepCol}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{col.lbl}</Text>
                <TouchableOpacity onPress={col.inc} style={styles.arrowBtn}>
                  <Ionicons name="chevron-up" size={20} color={colors.cyan} />
                </TouchableOpacity>
                <Text style={[styles.stepVal, { color: colors.text }]}>
                  {col.val}
                </Text>
                <TouchableOpacity onPress={col.dec} style={styles.arrowBtn}>
                  <Ionicons name="chevron-down" size={20} color={colors.cyan} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={onClose}
            >
              <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.cyan }]}
              onPress={() => {
                onSelect(`${fmt(hour)}:${fmt(minute)}`);
                onClose();
              }}
            >
              <Text style={{ color: colors.bg, fontWeight: '900' }}>Confirm</Text>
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
    padding: 24,
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 18 },
  title: { fontSize: 16, fontWeight: '900', marginBottom: 12, textAlign: 'center' },
  quickRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  quickBtn: { flex: 1, padding: 9, borderRadius: 8, alignItems: 'center' },
  stepperRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 10 },
  stepCol: { alignItems: 'center', gap: 4 },
  arrowBtn: { padding: 6 },
  stepVal: { fontSize: 22, fontWeight: '900' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actBtn: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center' },
});

