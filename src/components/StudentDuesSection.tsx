import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCanteen } from '../store/canteenStore';
import { FloorId } from '../types/canteen';

export const StudentDuesSection: React.FC = () => {
  const {
    colors,
    floors,
    studentDues,
    addStudentDue,
    markStudentDuePaid,
    removeStudentDue,
  } = useCanteen();

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [batch, setBatch] = useState('');
  const [amount, setAmount] = useState('');
  const [floorId, setFloorId] = useState<FloorId>('floor3');
  const [filterFloor, setFilterFloor] = useState<FloorId | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'paid'>(
    'all'
  );

  const filteredDues = studentDues.filter((d) => {
    if (filterFloor !== 'all' && d.floorId !== filterFloor) return false;
    if (filterStatus !== 'all' && d.status !== filterStatus) return false;
    return true;
  });

  const pendingTotal = studentDues
    .filter((d) => d.status === 'pending')
    .reduce((s, d) => s + d.amountRs, 0);

  const handleAdd = () => {
    const amt = parseFloat(amount || '0');
    if (!name.trim() || !mobile.trim() || amt <= 0) return;
    addStudentDue({
      studentName: name.trim(),
      mobile: mobile.trim(),
      batch: batch.trim() || 'General',
      floorId,
      date: new Date().toISOString().slice(0, 10),
      amountRs: amt,
    });
    setName('');
    setMobile('');
    setBatch('');
    setAmount('');
  };

  return (
    <View>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Student Dues Ledger
          </Text>
          <Text style={{ fontWeight: '900', color: colors.amber }}>
            Pending: ₹{pendingTotal}
          </Text>
        </View>

        <View style={styles.rowGap}>
          <TextInput
            style={[
              styles.input,
              {
                flex: 1.3,
                backgroundColor: colors.card2,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Student Name"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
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
            placeholder="Mobile"
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            value={mobile}
            onChangeText={setMobile}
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
            placeholder="Batch (e.g. MAZA-1A)"
            placeholderTextColor={colors.muted}
            value={batch}
            onChangeText={setBatch}
          />
          <TextInput
            style={[
              styles.input,
              {
                flex: 0.8,
                backgroundColor: colors.card2,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Amount ₹"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
          />
        </View>

        <View style={[styles.rowGap, { marginTop: 8, flexWrap: 'wrap' }]}>
          {floors.map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[
                styles.floorChip,
                {
                  backgroundColor:
                    floorId === f.id ? colors.cyan : colors.card2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setFloorId(f.id)}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color: floorId === f.id ? colors.bg : colors.text,
                }}
              >
                {f.shortLabel}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.cyan }]}
          onPress={handleAdd}
        >
          <Ionicons name="add-circle" size={16} color={colors.bg} />
          <Text style={[styles.addBtnText, { color: colors.bg }]}>
            Add Student Due
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={[styles.rowGap, { marginBottom: 10, flexWrap: 'wrap' }]}>
        {(['all', 'pending', 'paid'] as const).map((st) => (
          <TouchableOpacity
            key={st}
            style={[
              styles.floorChip,
              {
                backgroundColor:
                  filterStatus === st ? colors.amber : colors.card,
                borderColor: colors.border,
              },
            ]}
            onPress={() => setFilterStatus(st)}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                color: filterStatus === st ? colors.bg : colors.text,
              }}
            >
              {st.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[
            styles.floorChip,
            {
              backgroundColor:
                filterFloor === 'all' ? colors.cyan : colors.card,
              borderColor: colors.border,
            },
          ]}
          onPress={() => setFilterFloor('all')}
        >
          <Text
            style={{
              fontSize: 10,
              fontWeight: '800',
              color: filterFloor === 'all' ? colors.bg : colors.text,
            }}
          >
            ALL FLOORS
          </Text>
        </TouchableOpacity>
        {floors.map((f) => (
          <TouchableOpacity
            key={f.id}
            style={[
              styles.floorChip,
              {
                backgroundColor:
                  filterFloor === f.id ? colors.cyan : colors.card,
                borderColor: colors.border,
              },
            ]}
            onPress={() => setFilterFloor(f.id)}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                color: filterFloor === f.id ? colors.bg : colors.text,
              }}
            >
              {f.shortLabel}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {filteredDues.map((d) => (
        <View
          key={d.id}
          style={[
            styles.dueCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.dueName, { color: colors.text }]}>
              {d.studentName} ({d.batch})
            </Text>
            <Text
              style={{
                fontWeight: '900',
                color: d.status === 'paid' ? colors.green : colors.red,
              }}
            >
              ₹{d.amountRs} • {d.status.toUpperCase()}
            </Text>
          </View>
          <Text style={{ fontSize: 11, color: colors.muted, marginTop: 2 }}>
            {d.date} • {d.floorId} • {d.mobile}
          </Text>

          <View style={[styles.rowGap, { marginTop: 10 }]}>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={() => Linking.openURL(`tel:${d.mobile}`)}
            >
              <Ionicons name="call" size={14} color={colors.cyan} />
              <Text style={[styles.actText, { color: colors.text }]}>Call</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={() =>
                Linking.openURL(
                  `https://wa.me/91${d.mobile.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Namaste ${d.studentName}, CareerWill Canteen due of ₹${d.amountRs} (${d.date}) is pending.`
                  )}`
                )
              }
            >
              <Ionicons name="logo-whatsapp" size={14} color={colors.green} />
              <Text style={[styles.actText, { color: colors.text }]}>
                WhatsApp
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={() => Linking.openURL(`sms:${d.mobile}`)}
            >
              <Ionicons name="chatbubble" size={14} color={colors.amber} />
              <Text style={[styles.actText, { color: colors.text }]}>SMS</Text>
            </TouchableOpacity>
            {d.status === 'pending' && (
              <TouchableOpacity
                style={[styles.actBtn, { backgroundColor: colors.green }]}
                onPress={() => markStudentDuePaid(d.id)}
              >
                <Ionicons name="checkmark" size={14} color={colors.bg} />
                <Text style={[styles.actText, { color: colors.bg }]}>Paid</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actBtn, { backgroundColor: colors.card2 }]}
              onPress={() => removeStudentDue(d.id)}
            >
              <Ionicons name="trash" size={14} color={colors.red} />
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  cardTitle: { fontSize: 13, fontWeight: '900', marginBottom: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 8, padding: 9, fontSize: 12 },
  floorChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  addBtn: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    padding: 11,
    marginTop: 10,
  },
  addBtnText: { fontSize: 13, fontWeight: '900' },
  dueCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
  dueName: { fontSize: 14, fontWeight: '800' },
  actBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actText: { fontSize: 11, fontWeight: '800' },
});

