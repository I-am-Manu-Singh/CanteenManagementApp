import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ICON_CHOICES } from '../data/canteenConfig';
import { useCanteen } from '../store/canteenStore';
import { FloorId } from '../types/canteen';
import { DatePickerModal, TimePickerModal } from './DateTimePickerModal';

export const AdminSettingsTab: React.FC = () => {
  const {
    themeMode,
    colors,
    toggleTheme,
    floors,
    buildings,
    activeBuildingId,
    setActiveBuildingId,
    addBuilding,
    staffMembers,
    addStaffMember,
    removeStaffMember,
    menuItems,
    addMenuItem,
    removeMenuItem,
    breakSlots,
    addBreakSlot,
    removeBreakSlot,
    activeCouponCycle,
    setActiveCouponCycle,
    exportSettingsJson,
    restoreSettingsJson,
  } = useCanteen();

  const [newStaffHi, setNewStaffHi] = useState('');
  const [newStaffEn, setNewStaffEn] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [newStaffSalary, setNewStaffSalary] = useState('11000');
  const [newStaffFloor, setNewStaffFloor] = useState<FloorId>('basement');
  const [newStaffIcon, setNewStaffIcon] = useState('person');

  const [newItemHi, setNewItemHi] = useState('');
  const [newItemEn, setNewItemEn] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('15');
  const [newItemCost, setNewItemCost] = useState('9');
  const [newItemIcon, setNewItemIcon] = useState('fast-food');

  const [newBreakLabel, setNewBreakLabel] = useState('');
  const [newBreakStart, setNewBreakStart] = useState('12:30');
  const [newBreakEnd, setNewBreakEnd] = useState('12:40');
  const [timePickerTarget, setTimePickerTarget] = useState<
    'start' | 'end' | null
  >(null);

  const [newBldgName, setNewBldgName] = useState('');
  const [newBldgCode, setNewBldgCode] = useState('');

  const [couponCycleStart, setCouponCycleStart] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [couponCycleEnd, setCouponCycleEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [cycleDateTarget, setCycleDateTarget] = useState<
    'start' | 'end' | null
  >(null);

  const [restoreText, setRestoreText] = useState('');

  const handleExportSettings = async () => {
    const json = exportSettingsJson();
    if (Platform.OS === 'web') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'canteen-settings-backup.json';
      a.click();
      return;
    }
    try {
      const path = `${FileSystem.documentDirectory}canteen-settings-backup.json`;
      await FileSystem.writeAsStringAsync(path, json);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert('Backup Saved', path);
    } catch {
      Alert.alert('Error', 'Could not export settings.');
    }
  };

  return (
    <View>
      {/* Buildings Setup */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="business" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Buildings Setup ({buildings.length})
          </Text>
        </View>
        <View style={styles.rowGap}>
          <TextInput
            style={[
              styles.input,
              {
                flex: 1.5,
                backgroundColor: colors.card2,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Building Name"
            placeholderTextColor={colors.muted}
            value={newBldgName}
            onChangeText={setNewBldgName}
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
            placeholder="Code"
            placeholderTextColor={colors.muted}
            value={newBldgCode}
            onChangeText={setNewBldgCode}
          />
        </View>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.green, marginTop: 8 }]}
          onPress={() => {
            if (!newBldgName.trim()) return;
            addBuilding(newBldgName, newBldgCode || 'CW');
            setNewBldgName('');
            setNewBldgCode('');
          }}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>
            + Add Building
          </Text>
        </TouchableOpacity>
        {buildings.map((b) => (
          <TouchableOpacity
            key={b.id}
            style={[styles.listRow, { borderColor: colors.border }]}
            onPress={() => setActiveBuildingId(b.id)}
          >
            <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
              {b.name} ({b.code})
            </Text>
            <Text
              style={{
                color: activeBuildingId === b.id ? colors.green : colors.muted,
                fontWeight: '900',
                fontSize: 11,
              }}
            >
              {activeBuildingId === b.id ? 'ACTIVE' : 'SELECT'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Active Coupon Cycle */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="color-palette" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Coupon Cycle
          </Text>
        </View>
        <Text style={[styles.lbl, { color: colors.muted, marginTop: 10 }]}>
          Active Coupon Cycle ({activeCouponCycle})
        </Text>
        <View style={styles.rowGap}>
          <TouchableOpacity
            style={[
              styles.pickerBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setCycleDateTarget('start')}
          >
            <Ionicons name="calendar" size={14} color={colors.cyan} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
              Start: {couponCycleStart}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.pickerBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setCycleDateTarget('end')}
          >
            <Ionicons name="calendar" size={14} color={colors.cyan} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
              End: {couponCycleEnd}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Staff Management */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="people" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Admin Staff Management ({staffMembers.length})
          </Text>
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
            placeholder="Name (Hindi)"
            placeholderTextColor={colors.muted}
            value={newStaffHi}
            onChangeText={setNewStaffHi}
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
            placeholder="Name (English)"
            placeholderTextColor={colors.muted}
            value={newStaffEn}
            onChangeText={setNewStaffEn}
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
            placeholder="PIN (4 digits)"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            maxLength={4}
            value={newStaffPin}
            onChangeText={setNewStaffPin}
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
            placeholder="Monthly Salary ₹"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={newStaffSalary}
            onChangeText={setNewStaffSalary}
          />
        </View>

        {/* Floor & Icon Picker */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 8 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {floors.map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    newStaffFloor === f.id ? colors.cyan : colors.card2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setNewStaffFloor(f.id)}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '800',
                  color: newStaffFloor === f.id ? colors.bg : colors.text,
                }}
              >
                {f.shortLabel}
              </Text>
            </TouchableOpacity>
          ))}
          {ICON_CHOICES.slice(8).map((ic) => (
            <TouchableOpacity
              key={ic}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    newStaffIcon === ic ? colors.amber : colors.card2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setNewStaffIcon(ic)}
            >
              <Ionicons
                name={ic as any}
                size={14}
                color={newStaffIcon === ic ? colors.bg : colors.text}
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.green, marginTop: 8 }]}
          onPress={() => {
            const hi = newStaffHi.trim() || newStaffEn.trim();
            const en = newStaffEn.trim() || newStaffHi.trim();
            if (!hi || newStaffPin.length !== 4) return;
            addStaffMember({
              nameHi: hi,
              nameEn: en,
              avatarEmoji: newStaffIcon,
              defaultFloor: newStaffFloor,
              pin: newStaffPin,
              role: 'staff',
              monthlySalaryRs: parseInt(newStaffSalary || '11000', 10) || 11000,
            });
            setNewStaffHi('');
            setNewStaffEn('');
            setNewStaffPin('');
          }}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>+ Add Staff</Text>
        </TouchableOpacity>

        {staffMembers.map((s) => (
          <View
            key={s.id}
            style={[styles.listRow, { borderColor: colors.border }]}
          >
            <Ionicons
              name={(s.avatarEmoji as any) || 'person'}
              size={16}
              color={colors.cyan}
            />
            <Text style={{ color: colors.text, fontSize: 12, flex: 1, marginLeft: 8 }}>
              {s.nameEn} ({s.nameHi}) • PIN: {s.pin} • ₹{s.monthlySalaryRs}
            </Text>
            {s.role !== 'manager' && (
              <TouchableOpacity onPress={() => removeStaffMember(s.id)}>
                <Ionicons name="trash" size={16} color={colors.red} />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      {/* Menu Items Management */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="restaurant" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Admin Menu Items ({menuItems.length})
          </Text>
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
            placeholder="Item (Hindi)"
            placeholderTextColor={colors.muted}
            value={newItemHi}
            onChangeText={setNewItemHi}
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
            placeholder="Item (English)"
            placeholderTextColor={colors.muted}
            value={newItemEn}
            onChangeText={setNewItemEn}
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
            placeholder="Sell Price ₹"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={newItemPrice}
            onChangeText={setNewItemPrice}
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
            placeholder="Cost Price ₹"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={newItemCost}
            onChangeText={setNewItemCost}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 8 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {ICON_CHOICES.slice(0, 8).map((ic) => (
            <TouchableOpacity
              key={ic}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    newItemIcon === ic ? colors.amber : colors.card2,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setNewItemIcon(ic)}
            >
              <Ionicons
                name={ic as any}
                size={15}
                color={newItemIcon === ic ? colors.bg : colors.text}
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.green, marginTop: 8 }]}
          onPress={() => {
            const hi = newItemHi.trim() || newItemEn.trim();
            const en = newItemEn.trim() || newItemHi.trim();
            if (!hi) return;
            addMenuItem({
              nameHi: hi,
              nameEn: en,
              price: parseFloat(newItemPrice || '10') || 10,
              costPrice: parseFloat(newItemCost || '6') || 6,
              emoji: newItemIcon,
              category: 'packaged',
              prePackRecommended: false,
              isActive: true,
            });
            setNewItemHi('');
            setNewItemEn('');
          }}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>+ Add Item</Text>
        </TouchableOpacity>
        {menuItems.map((m) => (
          <View
            key={m.id}
            style={[styles.listRow, { borderColor: colors.border }]}
          >
            <Ionicons
              name={(m.emoji as any) || 'fast-food'}
              size={16}
              color={colors.amber}
            />
            <Text style={{ color: colors.text, fontSize: 12, flex: 1, marginLeft: 8 }}>
              {m.nameEn} — ₹{m.price} (Cost ₹{m.costPrice})
            </Text>
            <TouchableOpacity onPress={() => removeMenuItem(m.id)}>
              <Ionicons name="trash" size={16} color={colors.red} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Break Timings with Time Picker */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="time" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Break Timings ({breakSlots.length})
          </Text>
        </View>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.card2,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          placeholder="Break Label (e.g. Afternoon Break)"
          placeholderTextColor={colors.muted}
          value={newBreakLabel}
          onChangeText={setNewBreakLabel}
        />
        <View style={[styles.rowGap, { marginTop: 8 }]}>
          <TouchableOpacity
            style={[
              styles.pickerBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setTimePickerTarget('start')}
          >
            <Ionicons name="time-outline" size={15} color={colors.cyan} />
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
              Start: {newBreakStart}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.pickerBtn,
              { backgroundColor: colors.card2, borderColor: colors.border },
            ]}
            onPress={() => setTimePickerTarget('end')}
          >
            <Ionicons name="time-outline" size={15} color={colors.cyan} />
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
              End: {newBreakEnd}
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.green, marginTop: 8 }]}
          onPress={() => {
            if (!newBreakLabel.trim()) return;
            addBreakSlot({
              shift: 'morning',
              breakNumber: breakSlots.length + 1,
              labelHi: newBreakLabel.trim(),
              labelEn: newBreakLabel.trim(),
              startTime: newBreakStart,
              endTime: newBreakEnd,
              startMinutes: 750,
              endMinutes: 760,
              activeFloors: ['basement', 'floor3'],
            });
            setNewBreakLabel('');
          }}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>+ Add Break</Text>
        </TouchableOpacity>
        {breakSlots.map((b) => (
          <View
            key={b.id}
            style={[styles.listRow, { borderColor: colors.border }]}
          >
            <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
              {b.labelEn} ({b.startTime}–{b.endTime})
            </Text>
            <TouchableOpacity onPress={() => removeBreakSlot(b.id)}>
              <Ionicons name="trash" size={16} color={colors.red} />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Backup & Restore */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.titleRow}>
          <Ionicons name="cloud-download" size={16} color={colors.cyan} />
          <Text style={[styles.cardTitle, { color: colors.cyan }]}>
            Backup &amp; Restore Settings
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.cyan }]}
          onPress={handleExportSettings}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>
            Export Settings &amp; Coupons JSON
          </Text>
        </TouchableOpacity>
        <TextInput
          style={[
            styles.input,
            {
              marginTop: 10,
              minHeight: 60,
              backgroundColor: colors.card2,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          multiline
          placeholder="Paste backup JSON here to restore..."
          placeholderTextColor={colors.muted}
          value={restoreText}
          onChangeText={setRestoreText}
        />
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.amber, marginTop: 8 }]}
          onPress={() => {
            const ok = restoreSettingsJson(restoreText);
            Alert.alert(
              ok ? 'Restored' : 'Invalid JSON',
              ok ? 'Settings & coupons restored.' : 'Please paste valid JSON.'
            );
            if (ok) setRestoreText('');
          }}
        >
          <Text style={[styles.btnText, { color: colors.bg }]}>
            Restore from JSON
          </Text>
        </TouchableOpacity>
      </View>

      <TimePickerModal
        visible={timePickerTarget !== null}
        value={timePickerTarget === 'start' ? newBreakStart : newBreakEnd}
        onSelect={(t) => {
          if (timePickerTarget === 'start') setNewBreakStart(t);
          else setNewBreakEnd(t);
        }}
        onClose={() => setTimePickerTarget(null)}
      />

      <DatePickerModal
        visible={cycleDateTarget !== null}
        value={cycleDateTarget === 'start' ? couponCycleStart : couponCycleEnd}
        onSelect={(d) => {
          if (cycleDateTarget === 'start') {
            setCouponCycleStart(d);
            setActiveCouponCycle(`${d} to ${couponCycleEnd}`);
          } else {
            setCouponCycleEnd(d);
            setActiveCouponCycle(`${couponCycleStart} to ${d}`);
          }
        }}
        onClose={() => setCycleDateTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 13, fontWeight: '900' },
  lbl: { fontSize: 11, marginBottom: 4 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowGap: { flexDirection: 'row', gap: 8 },
  input: { borderWidth: 1, borderRadius: 8, padding: 8, fontSize: 12 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
  },
  btn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: { fontSize: 12, fontWeight: '900' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
  },
});
