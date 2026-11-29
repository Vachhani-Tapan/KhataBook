import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Modal,
  Alert, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiGet, apiPost } from '../api';

const CATEGORIES = [
  'Furniture', 'Rent', 'Electricity', 'Salary', 'Transport',
  'Repairs', 'Tea & Snacks', 'Internet & Phone', 'Other',
];

const fmtDate = (d) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });

export default function AddExpense() {
  const router = useRouter();
  const [number, setNumber] = useState(null);
  const [category, setCategory] = useState('');
  const [custom, setCustom] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGet('/expenses/next-number')
      .then((d) => setNumber(d.number))
      .catch(() => setNumber(null));
  }, []);

  const finalCategory = category === 'Other' ? custom.trim() : category;
  const canSave = !!finalCategory && Number(amount) > 0;

  const handleSave = async () => {
    try {
      setSaving(true);
      await apiPost('/expenses', {
        category: finalCategory,
        amount,
        note: note.trim(),
      });
      router.back();
    } catch (error) {
      Alert.alert('Could not save', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Add Expense',
          headerStyle: { backgroundColor: '#0052cc' },
          headerTintColor: '#fff',
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: '#f0f1f3' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={[styles.section, styles.topRow]}>
            <View>
              <Text style={styles.small}>Expense No.</Text>
              <Text style={styles.big}>{number ?? '-'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.small}>Date</Text>
              <Text style={styles.big}>{fmtDate(new Date())}</Text>
            </View>
          </View>

          <TouchableOpacity style={[styles.section, styles.pickRow]} onPress={() => setModal(true)}>
            <Ionicons name="grid-outline" size={24} color="#444" />
            <Text style={[styles.pickText, !category && { color: '#222' }]}>
              {category ? (category === 'Other' && custom ? custom : category) : 'Category'}
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#aaa" />
          </TouchableOpacity>

          {category === 'Other' && (
            <View style={[styles.section, { paddingVertical: 12 }]}>
              <TextInput
                style={styles.input}
                placeholder="Enter category name"
                placeholderTextColor="#999"
                value={custom}
                onChangeText={setCustom}
              />
            </View>
          )}

          <View style={[styles.section, { marginTop: 10 }]}>
            <TextInput
              style={styles.input}
              placeholder="Note (optional)"
              placeholderTextColor="#999"
              value={note}
              onChangeText={setNote}
            />
          </View>

          <View style={[styles.section, styles.amountRow]}>
            <Text style={styles.amountLabel}>Expense Amount</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="Enter Amount"
              placeholderTextColor="#999"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, (!canSave || saving) && styles.saveDisabled]}
            onPress={handleSave}
            disabled={!canSave || saving}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>SAVE EXPENSE</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Category</Text>
            <ScrollView>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={styles.option}
                  onPress={() => { setCategory(c); setModal(false); }}
                >
                  <Text style={[styles.optionText, c === category && styles.optionActive]}>{c}</Text>
                  {c === category && <Ionicons name="checkmark" size={20} color="#0052cc" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#fff', padding: 16, marginBottom: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { fontSize: 14, color: '#888' },
  big: { fontSize: 20, color: '#222', marginTop: 2 },
  pickRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 20 },
  pickText: { flex: 1, fontSize: 18, color: '#222', marginLeft: 14 },
  input: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 6, paddingHorizontal: 12,
    paddingVertical: 13, fontSize: 16, backgroundColor: '#fafafa',
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountLabel: { fontSize: 18, color: '#222' },
  amountInput: {
    width: 170, borderWidth: 1, borderColor: '#aaa', borderRadius: 6,
    paddingHorizontal: 12, paddingVertical: 12, fontSize: 17, textAlign: 'right',
  },
  footer: { padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee' },
  saveButton: { backgroundColor: '#0052cc', paddingVertical: 16, borderRadius: 6 },
  saveDisabled: { backgroundColor: '#c8c8c8' },
  saveText: { color: '#fff', textAlign: 'center', fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#fff', borderRadius: 10, maxHeight: '75%', paddingBottom: 8 },
  modalTitle: { fontSize: 18, fontWeight: '600', padding: 16, color: '#222' },
  option: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  optionText: { fontSize: 16, color: '#333' },
  optionActive: { color: '#0052cc', fontWeight: '600' },
});