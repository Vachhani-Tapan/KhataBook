import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Linking,
} from 'react-native';
import { Stack, useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet, apiPost, apiDelete } from '../../../api';
import { sendReminderChoice, openSMS, buildSmsMessage } from '../../../whatsappHelper';
import { imageUrl } from '../../../config';

const rupees = (paise) => {
  const v = Math.abs(paise || 0) / 100;
  return `₹ ${Number.isInteger(v) ? v : v.toFixed(2)}`;
};

const fmtDateTime = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  const dateStr = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
  const timeStr = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${dateStr} • ${timeStr}`;
};

const initials = (name) => {
  if (!name) return 'C';
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase();
};

export default function PartyDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const [party, setParty] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal for You Gave / You Got
  const [dialog, setDialog] = useState(null); // 'gave' | 'got'
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const data = await apiGet(`/parties/${id}/transactions`);
      setParty(data.party);
      setTransactions(data.transactions || []);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to load details');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [id])
  );

  const openDialog = (type) => {
    setAmount('');
    setNote('');
    setDialog(type);
  };

  const submit = async () => {
    if (!amount || Number(amount) <= 0) {
      return Alert.alert('Invalid Amount', 'Please enter a valid amount');
    }
    try {
      setSaving(true);
      const data = await apiPost(`/parties/${id}/transactions`, {
        type: dialog,
        amount,
        note: note.trim(),
      });
      setParty(data.party);
      setTransactions((prev) => [data.transaction, ...prev]);
      setDialog(null);
    } catch (error) {
      Alert.alert('Could not save', error.message || 'Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (tx) => {
    Alert.alert('Delete entry', `Delete this ${rupees(tx.amount)} entry?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const data = await apiDelete(`/parties/${id}/transactions/${tx._id}`);
            setParty(data.party);
            setTransactions((prev) => prev.filter((t) => t._id !== tx._id));
          } catch (error) {
            Alert.alert('Error', error.message);
          }
        },
      },
    ]);
  };

  // Compute running balance for each transaction (newest to oldest)
  const transactionsWithBal = useMemo(() => {
    if (!party || !transactions.length) return [];
    let cur = party.balance;
    return transactions.map((t) => {
      const rowBal = cur;
      // Reverse effect for previous row
      cur = t.type === 'gave' ? cur - t.amount : cur + t.amount;
      return { ...t, runningBal: rowBal };
    });
  }, [party, transactions]);

  const getPartyReminderMessage = async () => {
    let storeName = 'My Business';
    let smsTemplate = '';
    let qrUrl = '';
    try {
      const prof = await apiGet('/auth/profile');
      if (prof?.user?.businessName) storeName = prof.user.businessName;
      if (prof?.user?.smsTemplate) smsTemplate = prof.user.smsTemplate;
      if (prof?.user?.paymentQrCode) qrUrl = imageUrl(prof.user.paymentQrCode) || '';
    } catch (e) {}

    const balanceInRupees = Math.round((party.balance || 0) / 100);
    const dateFormatted = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    return {
      message: buildSmsMessage({
        template: smsTemplate,
        amount: balanceInRupees,
        balance: balanceInRupees,
        date: dateFormatted,
        businessName: storeName,
        partyName: party.name,
        qrUrl,
      }),
      qrUrl,
    };
  };

  const handleReminder = async () => {
    if (!party) return;
    const { message, qrUrl } = await getPartyReminderMessage();
    sendReminderChoice({
      phone: party.phone,
      message,
      partyName: party.name,
      qrUrl,
    });
  };

  const handleSMS = async () => {
    if (!party?.phone) {
      return Alert.alert('Missing Phone', 'Please add customer phone number first.');
    }
    const { message, qrUrl } = await getPartyReminderMessage();
    openSMS(party.phone, message, qrUrl);
  };

  if (loading || !party) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color="#0052cc" />
      </View>
    );
  }

  const isCustomer = party.type === 'customer';
  const get = party.balance > 0;
  const give = party.balance < 0;
  const balancePaise = party.balance || 0;

  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Blue Header with Bezel Safe Area Padding */}
      <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(party.name)}</Text>
          </View>

          <View style={styles.headerInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.partyName} numberOfLines={1}>{party.name}</Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgePillText}>{isCustomer ? 'Customer' : 'Supplier'}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => router.push('/book-profile')}>
              <Text style={styles.settingsSub}>View settings</Text>
            </TouchableOpacity>
          </View>

          {!!party.phone && (
            <TouchableOpacity
              style={styles.callBtn}
              onPress={() => Linking.openURL(`tel:${party.phone}`)}
            >
              <Ionicons name="call" size={20} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Floating Balance Card */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceTopRow}>
            <Text style={styles.balanceLabel}>
              {get ? 'You will get' : give ? 'You will give' : 'Settled up'}
            </Text>
            <Text
              style={[
                styles.balanceAmount,
                get && { color: '#c0392b' },
                give && { color: '#0052cc' },
                !get && !give && { color: '#333' },
              ]}
            >
              {rupees(balancePaise)}
            </Text>
          </View>

          {/* Collection Reminder Sub-bar */}
          <View style={styles.reminderBar}>
            <View style={styles.calendarIconCircle}>
              <Ionicons name="calendar-outline" size={16} color="#0052cc" />
            </View>
            <Text style={styles.reminderBarText}>Set collection reminder</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Collection Reminder', 'Select a date to remind this customer about pending dues.')
              }
            >
              <Text style={styles.setDateBtnText}>SET DATE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Action Row: Report | Reminder | SMS */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.actionItem}
          onPress={() => router.push(`/party/${id}/report`)}
        >
          <View style={styles.actionCircle}>
            <Ionicons name="document-text-outline" size={20} color="#0052cc" />
          </View>
          <Text style={styles.actionLabel}>Report</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleReminder}>
          <View style={[styles.actionCircle, { backgroundColor: '#e8f8f0' }]}>
            <FontAwesome name="whatsapp" size={22} color="#25D366" />
          </View>
          <Text style={styles.actionLabel}>Reminder</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem} onPress={handleSMS}>
          <View style={styles.actionCircle}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#0052cc" />
          </View>
          <Text style={styles.actionLabel}>SMS</Text>
        </TouchableOpacity>
      </View>

      {/* Centered Date Banner */}
      <View style={styles.dateBanner}>
        <Text style={styles.dateBannerText}>29 Nov 26 • Today</Text>
      </View>

      {/* Column Headers */}
      <View style={styles.colHeader}>
        <Text style={[styles.colText, { flex: 1.3 }]}>ENTRIES</Text>
        <Text style={[styles.colText, styles.colAmtGave]}>YOU GAVE</Text>
        <Text style={[styles.colText, styles.colAmtGot]}>YOU GOT</Text>
      </View>

      {/* Transactions List */}
      <FlatList
        data={transactionsWithBal}
        keyExtractor={(t) => t._id}
        contentContainerStyle={transactions.length === 0 ? styles.emptyWrap : { paddingBottom: 90 }}
        ListEmptyComponent={<Text style={styles.empty}>No entries yet</Text>}
        renderItem={({ item }) => {
          const isGave = item.type === 'gave';
          const balPositive = item.runningBal >= 0;
          return (
            <TouchableOpacity
              style={styles.entryCard}
              onLongPress={() => confirmDelete(item)}
              activeOpacity={0.8}
            >
              {/* Left Column: Date and Balance Badge */}
              <View style={styles.entryLeft}>
                <Text style={styles.entryDate}>{fmtDateTime(item.date || item.createdAt)}</Text>
                <View
                  style={[
                    styles.balPill,
                    balPositive ? styles.balPillRed : styles.balPillGreen,
                  ]}
                >
                  <Text
                    style={[
                      styles.balPillText,
                      balPositive ? { color: '#c0392b' } : { color: '#0052cc' },
                    ]}
                  >
                    Bal. {rupees(item.runningBal)}
                  </Text>
                </View>
                {!!item.note && <Text style={styles.entryNote}>{item.note}</Text>}
              </View>

              {/* Center Column: YOU GAVE */}
              <View style={[styles.gaveCell, isGave && styles.gaveCellActive]}>
                {isGave && <Text style={styles.gaveAmount}>{rupees(item.amount)}</Text>}
              </View>

              {/* Right Column: YOU GOT */}
              <View style={[styles.gotCell, !isGave && styles.gotCellActive]}>
                {!isGave && <Text style={styles.gotAmount}>{rupees(item.amount)}</Text>}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Bottom Sticky Footer with Big Red / Green Buttons */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btn, styles.gaveBtn]}
          onPress={() => openDialog('gave')}
        >
          <Text style={styles.btnText}>YOU GAVE ₹</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, styles.gotBtn]}
          onPress={() => openDialog('got')}
        >
          <Text style={styles.btnText}>YOU GOT ₹</Text>
        </TouchableOpacity>
      </View>

      {/* Add Entry Modal */}
      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => setDialog(null)}>
        <KeyboardAvoidingView
          style={styles.modalBg}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {dialog === 'gave' ? 'You gave' : 'You got'} {party.name}
            </Text>
            <View style={styles.amountRow}>
              <Text style={styles.rupee}>₹</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="Amount"
                placeholderTextColor="#999"
                keyboardType="decimal-pad"
                autoFocus
                value={amount}
                onChangeText={setAmount}
              />
            </View>
            <TextInput
              style={styles.noteInput}
              placeholder="Add a note (optional)"
              placeholderTextColor="#999"
              value={note}
              onChangeText={setNote}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancel} onPress={() => setDialog(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirm,
                  { backgroundColor: dialog === 'gave' ? '#c0392b' : '#0052cc' },
                  (!amount || saving) && { opacity: 0.5 },
                ]}
                onPress={submit}
                disabled={!amount || saving}
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmText}>SAVE</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f3f6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    backgroundColor: '#0052cc',
    paddingHorizontal: 16,
    paddingBottom: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  backBtn: {
    padding: 4,
    marginRight: 8,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#0052cc',
  },
  headerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  partyName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  badgePill: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgePillText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  settingsSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  callBtn: {
    padding: 8,
  },

  balanceCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  balanceLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  balanceAmount: {
    fontSize: 22,
    fontWeight: 'bold',
  },

  reminderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#edf5ff',
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  calendarIconCircle: {
    marginRight: 8,
  },
  reminderBarText: {
    flex: 1,
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  setDateBtnText: {
    fontSize: 12,
    color: '#0052cc',
    fontWeight: '700',
  },

  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginBottom: 8,
  },
  actionItem: {
    alignItems: 'center',
  },
  actionCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#edf5ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  actionLabel: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },

  dateBanner: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  dateBannerText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },

  colHeader: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  colText: {
    fontSize: 11,
    color: '#777',
    fontWeight: '600',
  },
  colAmtGave: {
    width: 95,
    textAlign: 'center',
    color: '#c0392b',
  },
  colAmtGot: {
    width: 95,
    textAlign: 'center',
    color: '#0052cc',
  },

  entryCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e8ecef',
    overflow: 'hidden',
  },
  entryLeft: {
    flex: 1.3,
    padding: 12,
    justifyContent: 'center',
  },
  entryDate: {
    fontSize: 12,
    color: '#333',
    fontWeight: '500',
  },
  balPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  balPillRed: {
    backgroundColor: '#fdecef',
  },
  balPillGreen: {
    backgroundColor: '#eaf6ef',
  },
  balPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  entryNote: {
    fontSize: 11,
    color: '#777',
    marginTop: 3,
  },

  gaveCell: {
    width: 95,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gaveCellActive: {
    backgroundColor: '#fdecef',
  },
  gaveAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#c0392b',
  },

  gotCell: {
    width: 95,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gotCellActive: {
    backgroundColor: '#eaf6ef',
  },
  gotAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0052cc',
  },

  emptyWrap: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: '#888',
    fontSize: 15,
    marginTop: 40,
  },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaveBtn: {
    backgroundColor: '#b01126',
  },
  gotBtn: {
    backgroundColor: '#0e7a4b',
  },
  btnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
    marginBottom: 14,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 12,
    backgroundColor: '#fafafa',
  },
  rupee: { fontSize: 22, color: '#444', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 22, paddingVertical: 12 },
  noteInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    backgroundColor: '#fafafa',
    marginTop: 12,
  },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ccc',
    alignItems: 'center',
  },
  cancelText: { color: '#444', fontWeight: '600' },
  confirm: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 6,
    alignItems: 'center',
  },
  confirmText: { color: '#fff', fontWeight: '700', letterSpacing: 0.5 },
});
