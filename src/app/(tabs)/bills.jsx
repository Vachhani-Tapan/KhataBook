import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Platform,
  StatusBar,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet, apiDelete } from '../../api';
import { removeToken, getShopName } from '../../storage';
import { sendReminderChoice } from '../../whatsappHelper';

const rupees = (paise) => {
  const v = Math.abs(paise || 0) / 100;
  return `₹ ${Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
};

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });

const ranges = () => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 86400000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return {
    todayStart: todayStart.toISOString(),
    todayEnd: todayEnd.toISOString(),
    monthStart: monthStart.toISOString(),
    monthEnd: monthEnd.toISOString(),
  };
};

const TABS = [
  { key: 'sale', label: 'Sale', fab: '+ ADD BILL', icon: 'document-text-outline', path: '/add-bill' },
  { key: 'purchase', label: 'Purchase', fab: '+ ADD PURCHASE', icon: 'cart-outline', path: '/add-bill' },
  { key: 'expense', label: 'Expense', fab: '+ ADD EXPENSE', icon: 'cash-outline', path: '/add-expense' },
];

export default function Bills() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState('sale');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [profile, setProfile] = useState(null);
  const [localShopName, setLocalShopName] = useState('');
  const [summary, setSummary] = useState({
    monthlySales: 0,
    monthlyPurchases: 0,
    todayIn: 0,
    todayOut: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const active = TABS.find((t) => t.key === tab) || TABS[0];

  const load = async () => {
    try {
      const q = ranges();
      const sumUrl = `/bills/summary?todayStart=${encodeURIComponent(q.todayStart)}&todayEnd=${encodeURIComponent(q.todayEnd)}&monthStart=${encodeURIComponent(q.monthStart)}&monthEnd=${encodeURIComponent(q.monthEnd)}`;

      const [sum, list, prof] = await Promise.all([
        apiGet(sumUrl),
        apiGet(tab === 'expense' ? '/expenses' : `/bills?type=${tab}`),
        apiGet('/auth/profile').catch(() => ({ user: null })),
      ]);

      setSummary(sum);
      setRows(tab === 'expense' ? list.expenses : list.bills);
      if (prof?.user) setProfile(prof.user);
    } catch (error) {
      if (error.status === 401) {
        await removeToken();
        router.replace('/login');
        return;
      }
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      getShopName().then((n) => { if (n) setLocalShopName(n); }).catch(() => {});
      load();
    }, [tab])
  );

  const switchTab = (key) => {
    if (key === tab) return;
    setSearch('');
    setLoading(true);
    setTab(key);
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      if (tab === 'expense') {
        return r.category.toLowerCase().includes(q) || String(r.number).includes(q);
      }
      const name = r.party ? r.party.name.toLowerCase() : 'cash sale';
      return name.includes(q) || String(r.number).includes(q);
    });
  }, [rows, search, tab]);

  const confirmDeleteExpense = (e) => {
    Alert.alert('Delete expense', `Delete Expense #${e.number}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiDelete(`/expenses/${e._id}`);
            load();
          } catch (error) {
            Alert.alert('Error', error.message);
          }
        },
      },
    ]);
  };

  const handleSendReminder = async (billItem) => {
    try {
      const data = await apiGet(`/bills/${billItem._id}/reminder`);
      const { phone, partyName, message, qrUrl } = data;

      sendReminderChoice({
        phone,
        message,
        partyName,
        qrUrl,
      });
    } catch (error) {
      Alert.alert('Reminder Error', error.message || 'Could not send reminder');
    }
  };

  const renderRow = ({ item }) => {
    if (tab === 'expense') {
      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.8}
          onLongPress={() => confirmDeleteExpense(item)}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#fdecef' }]}>
            <Ionicons name="cash-outline" size={22} color="#a50f4b" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{item.category}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Expense #{item.number}</Text>
            </View>
            <Text style={styles.rowDate}>{fmtDate(item.date)}</Text>
          </View>
          <Text style={styles.rowAmount}>{rupees(item.amount)}</Text>
        </TouchableOpacity>
      );
    }

    const isSale = tab === 'sale';
    const isUnpaid = item.status === 'unpaid' || item.paid === 0;
    const isFullyPaid = item.status === 'paid' || (item.paid && item.paid >= item.total);
    const isCashSale = !item.party;

    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: item._id } })}
      >
        {/* Left Circular Icon matching Screenshot 7 */}
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: isSale ? '#eef4ff' : '#eaf7f0' },
          ]}
        >
          <Ionicons
            name={isSale ? 'document-text-outline' : 'arrow-down-circle-outline'}
            size={22}
            color={isSale ? '#0052cc' : '#0052cc'}
          />
        </View>

        {/* Center: Name, Pill Badge, Date */}
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{item.party ? item.party.name : 'Cash Sale'}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {isSale ? 'Sale Bill' : 'Purchase'} #{item.number}
              </Text>
            </View>
            {isSale && item.party && isUnpaid && (
              <TouchableOpacity
                style={styles.reminderPill}
                onPress={(e) => {
                  e.stopPropagation();
                  handleSendReminder(item);
                }}
              >
                <FontAwesome name="whatsapp" size={13} color="#25D366" />
                <Text style={styles.reminderPillText}>REMIND</Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.rowDate}>{fmtDate(item.date)}</Text>
        </View>

        {/* Right: Amount & Status matching Screenshot 7 */}
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.rowAmount}>{rupees(item.total)}</Text>
          {isUnpaid ? (
            <Text style={[styles.statusText, { color: '#c0392b' }]}>Unpaid</Text>
          ) : isFullyPaid ? (
            <Text style={[styles.statusText, { color: '#0052cc' }]}>Fully Paid</Text>
          ) : isCashSale ? (
            <Text style={[styles.statusText, { color: '#666' }]}>Cash</Text>
          ) : (
            <Text style={[styles.statusText, { color: '#d98c00' }]}>Partial</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Blue Header with Bezel Safe Area Padding (Screenshot 7) */}
      <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
        {/* Top Business Title & Settings Row */}
        <View style={styles.topBizRow}>
          <TouchableOpacity
            style={styles.bizNameBtn}
            onPress={() => router.push('/book-profile')}
          >
            <Ionicons name="book" size={18} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.bizNameText}>
              {(profile?.businessName && profile.businessName !== 'My Business'
                ? profile.businessName
                : localShopName) ||
                profile?.businessName ||
                'My Business'}
            </Text>
            <Ionicons name="pencil" size={13} color="#fff" style={{ marginLeft: 6 }} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingsHeaderBtn}
            onPress={() => router.push('/sms-settings')}
          >
            <Ionicons name="settings-outline" size={18} color="#fff" style={{ marginRight: 4 }} />
            <Text style={styles.settingsHeaderText}>Settings</Text>
          </TouchableOpacity>
        </View>

        {/* Header Cards Row 1 */}
        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.smallCard}
            onPress={() => router.push('/reports')}
          >
            <Text style={[styles.smallAmount, { color: '#0052cc' }]}>
              {rupees(summary.monthlySales)} ›
            </Text>
            <Text style={styles.smallLabel}>Monthly Sales</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.smallCard}
            onPress={() => router.push('/reports')}
          >
            <Text style={[styles.smallAmount, { color: '#c0392b' }]}>
              {rupees(summary.monthlyPurchases)} ›
            </Text>
            <Text style={styles.smallLabel}>Monthly Purchases</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.smallCard, { flex: 0.9 }]}
            onPress={() => router.push('/reports')}
          >
            <Text style={styles.viewReports}>VIEW{'\n'}REPORTS ›</Text>
          </TouchableOpacity>
        </View>

        {/* Header Cards Row 2 (Today's IN & Today's OUT only) */}
        <View style={styles.todayCard}>
          <View style={styles.todayCell}>
            <Text style={styles.todayAmount}>{rupees(summary.todayIn)}</Text>
            <Text style={styles.smallLabel}>Today's IN</Text>
          </View>
          <View style={styles.todayDivider} />
          <View style={styles.todayCell}>
            <Text style={styles.todayAmount}>{rupees(summary.todayOut)}</Text>
            <Text style={styles.smallLabel}>Today's OUT</Text>
          </View>
        </View>

        {/* Tab Pills */}
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tab, tab === t.key && styles.tabActive]}
              onPress={() => switchTab(t.key)}
            >
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Search & Filter Bar matching Screenshot 7 */}
      <View style={styles.searchBarRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#777" />
          <TextInput
            style={styles.searchInput}
            placeholder={
              tab === 'sale'
                ? 'Search for sales transactions'
                : tab === 'purchase'
                  ? 'Search for purchase transactions'
                  : 'Search for Expenses'
            }
            placeholderTextColor="#999"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <TouchableOpacity style={styles.filterIconBtn}>
          <Ionicons name="funnel-outline" size={20} color="#0052cc" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.filterIconBtn}>
          <Ionicons name="reorder-three-outline" size={24} color="#0052cc" />
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#0052cc" />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(r) => r._id}
          renderItem={renderRow}
          contentContainerStyle={visible.length === 0 ? styles.emptyWrap : { paddingBottom: 110 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load(); }}
              colors={['#0052cc']}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="receipt-outline" size={64} color="#bbb" />
              <Text style={styles.emptyTitle}>
                {search ? 'No match found' : `No ${active.label.toLowerCase()} entries yet`}
              </Text>
              <Text style={styles.emptyText}>
                {search ? 'Try a different search' : 'Tap the button below to add one'}
              </Text>
            </View>
          }
        />
      )}

      {/* Bottom Floating Action Buttons matching Screenshot 7 */}
      <View style={styles.floatingButtonsRow}>
        {/* Left Pill: MORE Payment & Return */}
        <TouchableOpacity
          style={styles.morePaymentPill}
          onPress={() => router.push({ pathname: '/add-bill', params: { type: 'purchase' } })}
        >
          <Text style={styles.morePaymentText}>MORE</Text>
          <Text style={styles.morePaymentSub}>Payment & Return</Text>
        </TouchableOpacity>

        {/* Right Button: + ADD BILL */}
        <TouchableOpacity
          style={styles.addBillPill}
          onPress={() =>
            router.push(
              tab === 'expense'
                ? '/add-expense'
                : { pathname: '/add-bill', params: { type: tab } }
            )
          }
        >
          <Ionicons name="document-text" size={18} color="#fff" style={{ marginRight: 6 }} />
          <Text style={styles.addBillPillText}>{active.fab}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f6f8' },

  header: {
    backgroundColor: '#0052cc',
  },
  topBizRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  bizNameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bizNameText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
  settingsHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingsHeaderText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },

  cardsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  smallCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallAmount: { fontSize: 15, fontWeight: 'bold' },
  smallLabel: { fontSize: 11, color: '#666', marginTop: 2 },
  viewReports: { fontSize: 12, color: '#0052cc', fontWeight: '700', textAlign: 'center' },

  todayCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 6,
    marginHorizontal: 10,
    marginTop: 8,
    paddingVertical: 12,
  },
  todayCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  todayDivider: { width: 1, backgroundColor: '#eee', height: '80%', alignSelf: 'center' },
  todayAmount: { fontSize: 17, fontWeight: 'bold', color: '#222' },

  tabs: { flexDirection: 'row', marginTop: 12 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#fff',
  },
  tabText: { color: 'rgba(255,255,255,0.7)', fontSize: 15, fontWeight: '600' },
  tabTextActive: { color: '#fff', fontWeight: '700' },

  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 10,
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingHorizontal: 10,
    backgroundColor: '#fff',
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8, marginLeft: 6 },
  filterIconBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: '#222' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f3f6',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 12, color: '#666' },
  reminderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ebf2fc',
    borderWidth: 1,
    borderColor: '#0052cc',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  reminderPillText: { fontSize: 11, color: '#0052cc', fontWeight: '700' },
  rowDate: { fontSize: 12, color: '#888', marginTop: 4 },
  rowAmount: { fontSize: 16, fontWeight: '700', color: '#222' },
  statusText: { fontSize: 12, marginTop: 4, fontWeight: '600' },

  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#444', marginTop: 12 },
  emptyText: { fontSize: 13, color: '#888', marginTop: 4, textAlign: 'center' },

  /* Floating Buttons matching Screenshot 7 */
  floatingButtonsRow: {
    position: 'absolute',
    bottom: 18,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  morePaymentPill: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#002d62',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  morePaymentText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#002d62',
  },
  morePaymentSub: {
    fontSize: 10,
    color: '#002d62',
  },
  addBillPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#002d62',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  addBillPillText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
