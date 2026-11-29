import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  FlatList,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StatusBar,
  Image,
} from 'react-native';
import { Stack, useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet, apiPost } from '../api';
import { imageUrl } from '../config';

const money = (n) =>
  `₹ ${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });

export default function AddBill() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const type = params.type === 'purchase' ? 'purchase' : 'sale';
  const isSale = type === 'sale';
  const partyType = isSale ? 'customer' : 'supplier';
  const title = isSale ? 'Sale Bill' : 'Add Purchase';

  const [number, setNumber] = useState(null);
  const [parties, setParties] = useState([]);
  const [items, setItems] = useState([]);
  const [party, setParty] = useState(null);
  const [lines, setLines] = useState([]); // { item, name, stock, quantity, price }
  const [paid, setPaid] = useState('');
  const [mode, setMode] = useState('cash'); // 'cash' | 'online' | 'unpaid'
  const [partyModal, setPartyModal] = useState(false);
  const [itemModal, setItemModal] = useState(false);
  const [itemTab, setItemTab] = useState('products'); // 'products' | 'service'
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const waitingParty = useRef(null);
  const waitingItem = useRef(null);

  useEffect(() => {
    apiGet(`/bills/next-number?type=${type}`)
      .then((d) => setNumber(d.number))
      .catch(() => setNumber(null));
  }, [type]);

  const loadLists = async () => {
    try {
      const [p, i] = await Promise.all([
        apiGet(`/parties?type=${partyType}&search=`),
        apiGet('/items'),
      ]);
      setParties(p.parties);
      setItems(i.items);

      if (waitingParty.current) {
        const fresh = p.parties.find((x) => !waitingParty.current.has(x._id));
        if (fresh) setParty(fresh);
        waitingParty.current = null;
      }
      if (waitingItem.current) {
        const fresh = i.items.find((x) => !waitingItem.current.has(x._id));
        if (fresh) addLine(fresh);
        waitingItem.current = null;
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  useFocusEffect(useCallback(() => { loadLists(); }, [partyType]));

  const defaultPrice = (it) => String((isSale ? it.salePrice : it.purchasePrice) / 100);

  const addLine = (it) => {
    setLines((prev) => {
      if (prev.some((l) => l.item === it._id)) return prev;
      return [
        ...prev,
        { item: it._id, name: it.name, stock: it.currentStock, unit: it.unit, quantity: '1', price: defaultPrice(it) },
      ];
    });
  };

  const updateLine = (id, field, value) =>
    setLines((prev) => prev.map((l) => (l.item === id ? { ...l, [field]: value } : l)));

  const removeLine = (id) => setLines((prev) => prev.filter((l) => l.item !== id));

  const total = useMemo(
    () => lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.price) || 0), 0),
    [lines]
  );

  const paidNumber = mode === 'unpaid' ? 0 : paid === '' ? total : Number(paid) || 0;
  const due = Math.max(total - paidNumber, 0);

  const goAddParty = () => {
    waitingParty.current = new Set(parties.map((p) => p._id));
    setPartyModal(false);
    router.push({ pathname: '/add-party', params: { type: partyType } });
  };

  const goAddItem = () => {
    waitingItem.current = new Set(items.map((i) => i._id));
    setItemModal(false);
    router.push('/add-item');
  };

  const filteredParties = parties.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const filteredItems = items.filter((i) =>
    i.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleSave = async () => {
    if (lines.length === 0) return Alert.alert('Add items', 'Add at least one item');
    for (const l of lines) {
      if (!(Number(l.quantity) > 0)) return Alert.alert('Check quantity', `Enter a quantity for ${l.name}`);
      if (isSale && Number(l.quantity) > l.stock) {
        return Alert.alert('Not enough stock', `${l.name} has only ${l.stock} in stock`);
      }
    }
    if (!isSale && !party) return Alert.alert('Select party', 'Choose the supplier for this purchase');
    if (paidNumber > total) return Alert.alert('Check amount', 'Paid amount cannot be more than the total');
    if (due > 0 && !party) return Alert.alert('Select party', 'Choose a party for the unpaid amount');

    try {
      setSaving(true);
      const body = {
        type,
        party: party ? party._id : null,
        items: lines.map((l) => ({ item: l.item, quantity: l.quantity, price: l.price || '0' })),
        paymentMode: mode,
      };
      if (mode === 'unpaid') {
        body.paid = '0';
      } else if (paid !== '') {
        body.paid = paid;
      }
      const res = await apiPost('/bills', body);
      if (res?.bill?._id) {
        router.replace({ pathname: '/invoice/[id]', params: { id: res.bill._id } });
      } else {
        router.back();
      }
    } catch (error) {
      Alert.alert('Could not save', error.message);
    } finally {
      setSaving(false);
    }
  };

  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Main Top Header with Bezel Safe Area */}
      <View style={[styles.mainHeader, { paddingTop: topPadding + 6 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.mainBackBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.mainHeaderTitle}>{title}</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          {/* Number + date */}
          <View style={[styles.section, styles.topRow]}>
            <View>
              <Text style={styles.small}>{isSale ? 'Sale Bill Number' : 'Purchase Number'}</Text>
              <Text style={styles.big}>{number ?? '-'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.small}>Date</Text>
              <Text style={styles.big}>{fmtDate(new Date())}</Text>
            </View>
          </View>

          {/* Bill to */}
          <View style={styles.section}>
            <Text style={styles.small}>Bill To</Text>
            <TouchableOpacity style={styles.picker} onPress={() => { setSearch(''); setPartyModal(true); }}>
              <Ionicons name="search" size={18} color="#888" />
              <Text style={[styles.pickerText, party && { color: '#222' }]}>
                {party ? party.name : isSale ? 'Search from your parties (optional)' : 'Search from your parties'}
              </Text>
              {party && (
                <TouchableOpacity onPress={() => setParty(null)}>
                  <Ionicons name="close-circle" size={20} color="#999" />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={goAddParty}>
              <Text style={styles.link}>+ ADD NEW PARTY</Text>
            </TouchableOpacity>
          </View>

          {/* Items */}
          <View style={styles.section}>
            <Text style={styles.small}>Items</Text>

            {lines.map((l) => (
              <View key={l.item} style={styles.line}>
                <View style={styles.lineTop}>
                  <Text style={styles.lineName} numberOfLines={1}>{l.name}</Text>
                  <TouchableOpacity onPress={() => removeLine(l.item)}>
                    <Ionicons name="trash-outline" size={18} color="#c0392b" />
                  </TouchableOpacity>
                </View>

                <View style={styles.lineInputs}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tiny}>Quantity ({l.unit})</Text>
                    <TextInput
                      style={styles.lineInput}
                      keyboardType="decimal-pad"
                      value={l.quantity}
                      onChangeText={(v) => updateLine(l.item, 'quantity', v)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tiny}>Price (₹)</Text>
                    <TextInput
                      style={styles.lineInput}
                      keyboardType="decimal-pad"
                      value={l.price}
                      onChangeText={(v) => updateLine(l.item, 'price', v)}
                    />
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                    <Text style={styles.tiny}>Total</Text>
                    <Text style={styles.lineTotal}>
                      {money((Number(l.quantity) || 0) * (Number(l.price) || 0))}
                    </Text>
                  </View>
                </View>

                {isSale && (
                  <Text style={[styles.stockHint, Number(l.quantity) > l.stock && { color: '#c0392b' }]}>
                    Current stock: {l.stock}
                  </Text>
                )}
              </View>
            ))}

            <TouchableOpacity style={styles.picker} onPress={() => { setSearch(''); setItemModal(true); }}>
              <Ionicons name="cube-outline" size={22} color="#888" />
              <Text style={styles.pickerText}>Enter items from inventory</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={goAddItem}>
              <Text style={styles.link}>+ ADD NEW ITEM</Text>
            </TouchableOpacity>
          </View>

          {/* Amount & 3 Payment Modes: Cash | Online | Unpaid */}
          <View style={styles.section}>
            <View style={styles.amountRow}>
              <Text style={styles.amountLabel}>{isSale ? 'Sale Bill Amount' : 'Purchase Amount'}</Text>
              <Text style={styles.totalText}>{money(total)}</Text>
            </View>

            <View style={[styles.amountRow, { marginTop: 14 }]}>
              <Text style={styles.paidLabel}>{isSale ? 'Amount Received' : 'Amount Paid'}</Text>
              <TextInput
                style={[styles.paidInput, mode === 'unpaid' && { color: '#c0392b' }]}
                placeholder={mode === 'unpaid' ? '0' : String(total)}
                placeholderTextColor="#999"
                keyboardType="decimal-pad"
                editable={mode !== 'unpaid'}
                value={mode === 'unpaid' ? '0' : paid}
                onChangeText={setPaid}
              />
            </View>

            {due > 0 && (
              <Text style={styles.dueText}>
                {money(due)} {isSale ? 'will be added to what the party owes you' : 'will be added to what you owe the party'}
              </Text>
            )}

            {/* 3 Options: Cash | Online | Unpaid (Screenshot 7 requirement) */}
            <View style={styles.modeRow}>
              {[
                { key: 'cash', label: 'Cash' },
                { key: 'online', label: 'Online' },
                { key: 'unpaid', label: 'Unpaid' },
              ].map((m) => (
                <TouchableOpacity
                  key={m.key}
                  style={[
                    styles.modeBtn,
                    mode === m.key && styles.modeActive,
                    mode === m.key && m.key === 'unpaid' && { backgroundColor: '#c0392b' },
                  ]}
                  onPress={() => {
                    setMode(m.key);
                    if (m.key === 'unpaid') {
                      setPaid('0');
                    } else if (paid === '0') {
                      setPaid('');
                    }
                  }}
                >
                  <Text style={[styles.modeText, mode === m.key && { color: '#fff' }]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, (lines.length === 0 || saving) && styles.saveDisabled]}
            onPress={handleSave}
            disabled={lines.length === 0 || saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveText}>{isSale ? 'SAVE BILL' : 'SAVE PURCHASE'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Party picker modal */}
      <Modal visible={partyModal} animationType="slide" onRequestClose={() => setPartyModal(false)}>
        <View style={[styles.modalScreen, { paddingTop: topPadding + 6 }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setPartyModal(false)}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalHeaderText}>Select Party</Text>
          </View>
          <TextInput
            style={styles.modalSearch}
            placeholder="Search party by name"
            placeholderTextColor="#999"
            value={search}
            onChangeText={setSearch}
          />
          <FlatList
            data={filteredParties}
            keyExtractor={(p) => p._id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.empty}>No parties found</Text>}
            ListFooterComponent={
              <TouchableOpacity style={styles.addNewRow} onPress={goAddParty}>
                <Text style={styles.link}>+ ADD NEW PARTY</Text>
              </TouchableOpacity>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.pickRow}
                onPress={() => { setParty(item); setPartyModal(false); }}
              >
                <Text style={styles.pickName}>{item.name}</Text>
                {!!item.phone && <Text style={styles.pickSub}>+91 {item.phone}</Text>}
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>

      {/* Add Items to your Invoice Modal (Screenshot 6 Layout) */}
      <Modal visible={itemModal} animationType="slide" onRequestClose={() => setItemModal(false)}>
        <View style={styles.itemModalContainer}>
          {/* Top Navy Blue Header matching Screenshot 6 */}
          <View style={[styles.itemModalHeader, { paddingTop: topPadding + 6 }]}>
            <TouchableOpacity onPress={() => setItemModal(false)}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.itemModalHeaderTitle}>{title}</Text>
            <TouchableOpacity onPress={() => setItemModal(false)} style={styles.itemModalCloseCircle}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Heading */}
          <Text style={styles.itemModalBigTitle}>Add Items to your Invoice</Text>

          {/* Rounded Search Bar */}
          <View style={styles.itemModalSearchRow}>
            <Ionicons name="search" size={20} color="#0052cc" />
            <TextInput
              style={styles.itemModalSearchInput}
              placeholder="Search for your created items"
              placeholderTextColor="#888"
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* Product / Service Filter Pills */}
          <View style={styles.tabPillsRow}>
            <TouchableOpacity
              style={[styles.tabPill, itemTab === 'products' && styles.tabPillActive]}
              onPress={() => setItemTab('products')}
            >
              <Text style={[styles.tabPillText, itemTab === 'products' && styles.tabPillTextActive]}>
                Products
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabPill, itemTab === 'service' && styles.tabPillActive]}
              onPress={() => setItemTab('service')}
            >
              <Text style={[styles.tabPillText, itemTab === 'service' && styles.tabPillTextActive]}>
                Service
              </Text>
            </TouchableOpacity>
          </View>

          {/* Create New Item Link */}
          <TouchableOpacity style={styles.createItemLink} onPress={goAddItem}>
            <Ionicons name="add" size={20} color="#0052cc" />
            <Text style={styles.createItemLinkText}>CREATE NEW ITEM</Text>
          </TouchableOpacity>

          {/* Items List matching Screenshot 6 */}
          <FlatList
            data={filteredItems}
            keyExtractor={(i) => i._id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
            ListEmptyComponent={<Text style={styles.empty}>No items found</Text>}
            renderItem={({ item }) => {
              const addedLine = lines.find((l) => l.item === item._id);
              const isAdded = !!addedLine;
              const priceRupees = (isSale ? item.salePrice : item.purchasePrice) / 100;

              return (
                <View style={styles.itemCard}>
                  {/* Thumbnail / Image */}
                  <View style={styles.itemImgBox}>
                    {item.photo ? (
                      <Image source={{ uri: imageUrl(item.photo) }} style={styles.itemImg} resizeMode="cover" />
                    ) : (
                      <Ionicons name="cube-outline" size={28} color="#777" />
                    )}
                  </View>

                  {/* Item Details */}
                  <View style={styles.itemCardContent}>
                    <Text style={styles.itemCardName}>{item.name}</Text>
                    <View style={styles.itemMetaRow}>
                      <View style={{ marginRight: 24 }}>
                        <Text style={styles.itemMetaLabel}>Sales Price (₹)</Text>
                        <Text style={styles.itemMetaVal}>₹ {priceRupees.toFixed(0)}</Text>
                      </View>
                      <View>
                        <Text style={styles.itemMetaLabel}>Current Stock</Text>
                        <Text style={styles.itemMetaVal}>{item.currentStock}</Text>
                      </View>
                    </View>
                  </View>

                  {/* ADD Button */}
                  <TouchableOpacity
                    style={[styles.addBtn, isAdded && styles.addBtnActive]}
                    onPress={() => {
                      if (!isAdded) {
                        addLine(item);
                      } else {
                        removeLine(item._id);
                      }
                    }}
                  >
                    <Text style={[styles.addBtnText, isAdded && styles.addBtnTextActive]}>
                      {isAdded ? 'ADDED' : 'ADD'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f1f3' },

  mainHeader: {
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  mainBackBtn: {
    padding: 4,
    marginRight: 10,
  },
  mainHeaderTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },

  section: { backgroundColor: '#fff', padding: 16, marginBottom: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  small: { fontSize: 14, color: '#888' },
  big: { fontSize: 20, color: '#222', marginTop: 2 },
  tiny: { fontSize: 12, color: '#888', marginBottom: 4 },

  picker: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f5f5f5',
    borderRadius: 6, paddingHorizontal: 12, paddingVertical: 14, marginTop: 10,
  },
  pickerText: { flex: 1, fontSize: 16, color: '#999', marginLeft: 10 },
  link: { color: '#0052cc', fontSize: 15, fontWeight: '600', marginTop: 14, letterSpacing: 0.3 },

  line: { borderBottomWidth: 1, borderBottomColor: '#eee', paddingVertical: 12 },
  lineTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lineName: { flex: 1, fontSize: 17, fontWeight: '600', color: '#222', marginRight: 10 },
  lineInputs: { flexDirection: 'row', gap: 10, marginTop: 10 },
  lineInput: {
    borderWidth: 1, borderColor: '#ddd', borderRadius: 6, paddingHorizontal: 10,
    paddingVertical: 8, fontSize: 16, backgroundColor: '#fafafa',
  },
  lineTotal: { fontSize: 16, fontWeight: '600', color: '#222', paddingVertical: 8 },
  stockHint: { fontSize: 12, color: '#888', marginTop: 6 },

  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountLabel: { fontSize: 18, color: '#222' },
  totalText: { fontSize: 22, fontWeight: 'bold', color: '#222' },
  paidLabel: { fontSize: 16, color: '#444' },
  paidInput: {
    width: 160, borderWidth: 1, borderColor: '#aaa', borderRadius: 6,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 17, textAlign: 'right',
  },
  dueText: { color: '#c0392b', fontSize: 13, marginTop: 10 },

  modeRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modeBtn: {
    flex: 1, paddingVertical: 11, borderRadius: 6, borderWidth: 1,
    borderColor: '#ccc', alignItems: 'center',
  },
  modeActive: { backgroundColor: '#0052cc', borderColor: '#0052cc' },
  modeText: { fontSize: 14, color: '#555', fontWeight: '600' },

  footer: { padding: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e0e0e0' },
  saveButton: { backgroundColor: '#0052cc', paddingVertical: 15, borderRadius: 8, alignItems: 'center' },
  saveDisabled: { opacity: 0.4 },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },

  modalScreen: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#0052cc',
    padding: 16, gap: 12,
  },
  modalHeaderText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  modalSearch: {
    margin: 12, borderWidth: 1, borderColor: '#ddd', borderRadius: 6,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#fafafa',
  },
  pickRow: {
    paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1,
    borderBottomColor: '#eee', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  pickName: { fontSize: 16, color: '#222', fontWeight: '500' },
  pickSub: { fontSize: 13, color: '#888', marginTop: 2 },
  addNewRow: { padding: 16, alignItems: 'center' },
  empty: { textAlign: 'center', color: '#888', fontSize: 15, marginTop: 40 },

  /* Add Items to your Invoice Modal Styles (Screenshot 6) */
  itemModalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  itemModalHeader: {
    backgroundColor: '#062247',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  itemModalHeaderTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  itemModalCloseCircle: {
    padding: 2,
  },
  itemModalBigTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111',
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  itemModalSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f4f8',
    borderRadius: 24,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  itemModalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#222',
    marginLeft: 8,
  },
  tabPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 16,
  },
  tabPill: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  tabPillActive: {
    borderColor: '#0052cc',
    backgroundColor: '#edf5ff',
  },
  tabPillText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  tabPillTextActive: {
    color: '#0052cc',
    fontWeight: '700',
  },
  createItemLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  createItemLinkText: {
    fontSize: 13,
    color: '#0052cc',
    fontWeight: '700',
    marginLeft: 6,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemImgBox: {
    width: 50,
    height: 50,
    borderRadius: 6,
    backgroundColor: '#f0f3f6',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginRight: 12,
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemCardContent: {
    flex: 1,
  },
  itemCardName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
    marginBottom: 4,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemMetaLabel: {
    fontSize: 10,
    color: '#888',
  },
  itemMetaVal: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#222',
    marginTop: 2,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: '#0052cc',
    borderRadius: 6,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  addBtnActive: {
    backgroundColor: '#0052cc',
  },
  addBtnText: {
    color: '#0052cc',
    fontSize: 12,
    fontWeight: '700',
  },
  addBtnTextActive: {
    color: '#fff',
  },
});
