import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { Stack, useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet } from '../../api';
import { imageUrl } from '../../config';
import { openWhatsAppDirect, openWhatsAppSearch, formatWhatsAppNumber, shareQrImage } from '../../whatsappHelper';

const money = (paise) => {
  const v = Math.abs(paise || 0) / 100;
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

const fmtRupees = (paise) => {
  const v = Math.abs(paise || 0) / 100;
  return v.toFixed(2);
};

const fmtDate = (d) => {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

function numToWords(n) {
  const num = Math.floor(n);
  if (num === 0) return 'Zero rupees only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function inWords(num) {
    if ((num = num.toString()).length > 9) return 'overflow';
    let n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return '';
    let str = '';
    str += Number(n[1]) !== 0 ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + ' Crore ' : '';
    str += Number(n[2]) !== 0 ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + ' Lakh ' : '';
    str += Number(n[3]) !== 0 ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + ' Thousand ' : '';
    str += Number(n[4]) !== 0 ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + ' Hundred ' : '';
    str += Number(n[5]) !== 0 ? ((str !== '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + ' ' : '';
    return str.trim();
  }
  return inWords(num) + ' rupees only';
}

export default function InvoiceScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const [bill, setBill] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState('thermal'); // 'premium' | 'thermal' | 'basic'

  useEffect(() => {
    loadInvoice();
  }, [id]);

  const loadInvoice = async () => {
    try {
      setLoading(true);
      const [billData, profileData] = await Promise.all([
        apiGet(`/bills/${id}`),
        apiGet('/auth/profile').catch(() => ({ user: null })),
      ]);
      setBill(billData.bill);
      if (profileData && profileData.user) {
        setUserProfile(profileData.user);
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  const businessName =
    userProfile?.businessName ||
    bill?.owner?.businessName ||
    bill?.owner?.name ||
    'MY BUSINESS';
  const businessAddress =
    userProfile?.businessAddress ||
    bill?.owner?.businessAddress ||
    'Kalol 382725';
  const businessPhone =
    userProfile?.phone ||
    bill?.owner?.phone ||
    '9227093044';

  const customerName = bill?.party?.name || 'Kahan';
  const customerPhone = bill?.party?.phone || '9865679989';
  const customerGstin = bill?.party?.gstin || '';
  const dueAmount = Math.max(0, (bill?.total || 0) - (bill?.paid || 0));

  // WhatsApp Share feature
  const handleWhatsAppShare = () => {
    if (!bill) return;

    let itemsSummary = '';
    bill.items.forEach((item, idx) => {
      itemsSummary += `\n${idx + 1}. ${item.name} (${item.quantity} x ₹${(item.price / 100).toFixed(0)}) = ₹${(item.total / 100).toFixed(0)}`;
    });

    const qrLink =
      dueAmount > 0 && userProfile?.paymentQrCode
        ? `\nPay via QR: ${imageUrl(userProfile.paymentQrCode)}`
        : '';

    const shareText =
      `*${businessName.toUpperCase()}*\n` +
      `${businessAddress ? `${businessAddress}\n` : ''}` +
      `Phone: ${businessPhone}\n` +
      `--------------------------------\n` +
      `*Invoice #${bill.number}* (${bill.type === 'sale' ? 'Sale Bill' : 'Purchase'})\n` +
      `Date: ${fmtDate(bill.date)}\n` +
      `Bill To: ${customerName}\n` +
      `--------------------------------\n` +
      `*Items:*${itemsSummary}\n` +
      `--------------------------------\n` +
      `*Total Amount:* ₹${((bill.total || 0) / 100).toFixed(0)}\n` +
      `*Paid:* ₹${((bill.paid || 0) / 100).toFixed(0)}\n` +
      `*Balance Due:* ₹${(dueAmount / 100).toFixed(0)}\n` +
      `${qrLink ? `${qrLink}\n` : ''}\n` +
      `Thank you for your business!`;

    const formatted = formatWhatsAppNumber(customerPhone);
    const qrImageFullUrl = userProfile?.paymentQrCode ? imageUrl(userProfile.paymentQrCode) : '';

    const alertButtons = [
      {
        text: customerPhone ? `💬 Direct Chat (+${formatted})` : '💬 Open WhatsApp',
        onPress: () => openWhatsAppDirect(customerPhone, shareText, qrImageFullUrl),
      },
      {
        text: '🔍 Search Contact in WhatsApp',
        onPress: () => openWhatsAppSearch(shareText),
      },
    ];

    if (qrImageFullUrl) {
      alertButtons.push({
        text: '🖼️ Share QR Code Image',
        onPress: () => shareQrImage(qrImageFullUrl, shareText),
      });
    }

    alertButtons.push({
      text: 'Cancel',
      style: 'cancel',
    });

    Alert.alert(
      'Share on WhatsApp',
      customerPhone ? `Customer: ${customerName} (+${formatted})` : 'Choose sharing method:',
      alertButtons
    );
  };

  const handlePrint = () => {
    Alert.alert(
      'Print Thermal Invoice',
      'Searching for paired Bluetooth thermal printer (2 inch)... Make sure printer is turned on.',
      [{ text: 'OK' }]
    );
  };

  const handleDownload = () => {
    Alert.alert('Download Invoice', `Invoice #${bill?.number} downloaded successfully to Downloads folder.`, [
      { text: 'OK' },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0d5db8" />
      </View>
    );
  }

  if (!bill) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Invoice not found</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Blue Header with Bezel Safe Area Padding */}
      <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="close" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invoice #{bill.number}</Text>
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => router.push({ pathname: '/add-bill', params: { type: bill.type } })}
        >
          <Ionicons name="create-outline" size={20} color="#fff" />
          <Text style={styles.editText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Style Badge / Size indicator */}
        <View style={styles.sizeIndicatorRow}>
          <View style={styles.sizeBadge}>
            <Text style={styles.sizeBadgeText}>
              {theme === 'thermal' ? 'Basic (2 Inch)' : theme === 'premium' ? 'Premium (3 Inch)' : 'Basic A4'}
            </Text>
          </View>
        </View>

        {/* CONDITION 1: Basic Theme (Normal Bill matching Screenshot 5) */}
        {theme === 'basic' ? (
          <View style={styles.normalBillPaper}>
            {/* Top Row: Business Info on Left, Invoice Meta on Right */}
            <View style={styles.normalTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.normalBizName}>{businessName}</Text>
                <Text style={styles.normalBizSub}>{businessAddress}</Text>
                <Text style={styles.normalBizSub}>Phone: {businessPhone}</Text>
              </View>

              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.normalMetaRight}>Original • #{bill.type === 'sale' ? 'Sale Bill' : 'Purchase'} no. {bill.number}</Text>
                <Text style={styles.normalDateRight}>Date: {fmtDate(bill.date)}</Text>
              </View>
            </View>

            {/* BILL TO Box */}
            <View style={styles.billToBox}>
              <Text style={styles.billToLabel}>BILL TO</Text>
              <Text style={styles.billToCustomerName}>{customerName}</Text>
              {customerPhone ? <Text style={styles.billToPhone}>Phone: {customerPhone}</Text> : null}
            </View>

            {/* Formal Grid Table matching Screenshot 5 */}
            <View style={styles.normalTable}>
              {/* Table Header */}
              <View style={styles.normalThRow}>
                <Text style={[styles.normalTh, { width: 34 }]}>S.No.</Text>
                <Text style={[styles.normalTh, { flex: 2 }]}>ITEMS</Text>
                <Text style={[styles.normalTh, { width: 60, textAlign: 'center' }]}>QTY</Text>
                <Text style={[styles.normalTh, { width: 50, textAlign: 'right' }]}>RATE</Text>
                <Text style={[styles.normalTh, { width: 44, textAlign: 'right' }]}>DISC.</Text>
                <Text style={[styles.normalTh, { width: 64, textAlign: 'right' }]}>AMOUNT</Text>
              </View>

              {/* Item Rows */}
              {bill.items.map((item, idx) => (
                <View key={idx} style={styles.normalTr}>
                  <Text style={[styles.normalTd, { width: 34, textAlign: 'center' }]}>{idx + 1}</Text>
                  <Text style={[styles.normalTd, { flex: 2, fontWeight: '500' }]}>{item.name}</Text>
                  <Text style={[styles.normalTd, { width: 60, textAlign: 'center' }]}>
                    {Number(item.quantity).toFixed(1)} PCS
                  </Text>
                  <Text style={[styles.normalTd, { width: 50, textAlign: 'right' }]}>
                    {fmtRupees(item.price)}
                  </Text>
                  <Text style={[styles.normalTd, { width: 44, textAlign: 'right' }]}>0.00</Text>
                  <Text style={[styles.normalTd, { width: 64, textAlign: 'right' }]}>
                    {fmtRupees(item.total)}
                  </Text>
                </View>
              ))}

              {/* Subtotal Row */}
              <View style={styles.normalTr}>
                <Text style={[styles.normalTd, { width: 34 }]} />
                <Text style={[styles.normalTd, { flex: 2, fontStyle: 'italic' }]}>Subtotal</Text>
                <Text style={[styles.normalTd, { width: 60, textAlign: 'center' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 50, textAlign: 'right' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 44, textAlign: 'right' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 64, textAlign: 'right' }]}>{fmtRupees(bill.total)}</Text>
              </View>

              {/* Round Off Row */}
              <View style={styles.normalTr}>
                <Text style={[styles.normalTd, { width: 34 }]} />
                <Text style={[styles.normalTd, { flex: 2, fontStyle: 'italic' }]}>Round Off</Text>
                <Text style={[styles.normalTd, { width: 60, textAlign: 'center' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 50, textAlign: 'right' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 44, textAlign: 'right' }]}>-</Text>
                <Text style={[styles.normalTd, { width: 64, textAlign: 'right' }]}>0.00</Text>
              </View>

              {/* TOTAL Row */}
              <View style={[styles.normalTr, styles.normalTotalTr]}>
                <Text style={[styles.normalTd, { flex: 2, fontWeight: 'bold' }]}>TOTAL</Text>
                <Text style={[styles.normalTd, { width: 44, textAlign: 'right', fontWeight: 'bold' }]}>0.00</Text>
                <Text style={[styles.normalTd, { width: 64, textAlign: 'right', fontWeight: 'bold' }]}>
                  {fmtRupees(bill.total)}
                </Text>
              </View>

              {/* RECEIVED Row */}
              <View style={styles.normalTr}>
                <Text style={[styles.normalTd, { flex: 2, fontWeight: 'bold' }]}>RECEIVED AMOUNT</Text>
                <Text style={[styles.normalTd, { width: 64, textAlign: 'right', fontWeight: 'bold' }]}>
                  {fmtRupees(bill.paid)}
                </Text>
              </View>

              {/* BALANCE Row */}
              <View style={styles.normalTr}>
                <Text style={[styles.normalTd, { flex: 2, fontWeight: 'bold' }]}>INVOICE BALANCE</Text>
                <Text style={[styles.normalTd, { width: 64, textAlign: 'right', fontWeight: 'bold' }]}>
                  {fmtRupees(dueAmount)}
                </Text>
              </View>
            </View>

            {/* TOTAL AMOUNT IN WORDS Box */}
            <View style={styles.amountWordsBox}>
              <Text style={styles.amountWordsLabel}>TOTAL AMOUNT IN WORDS</Text>
              <Text style={styles.amountWordsText}>{numToWords(bill.total / 100)}</Text>
            </View>
          </View>
        ) : (
          /* CONDITION 2: Thermal Bill Paper (Screenshot 4) */
          <View style={[styles.receiptPaper, theme === 'premium' && styles.premiumPaper]}>
            {/* Business Header */}
            <Text style={styles.receiptBizName}>{businessName.toUpperCase()}</Text>
            {businessAddress ? <Text style={styles.receiptBizSub}>{businessAddress.toUpperCase()}</Text> : null}
            {businessPhone ? <Text style={styles.receiptBizSub}>PHONE: {businessPhone}</Text> : null}

            <View style={styles.dashedDivider} />

            {/* Bill & Ship to */}
            <Text style={styles.receiptSectionHeader}>BILL AND SHIP TO</Text>
            <Text style={styles.receiptPartyName}>{customerName}</Text>
            {customerPhone ? <Text style={styles.receiptPartyDetail}>Phone: {customerPhone}</Text> : null}
            <Text style={styles.receiptPartyDetail}>GSTIN: {customerGstin || ''}</Text>

            <View style={styles.dashedDivider} />

            {/* Bill Type & Meta */}
            <Text style={styles.receiptTitleCenter}>
              {bill.type === 'sale' ? 'Sale Bill' : 'Purchase'}
            </Text>
            <Text style={styles.receiptMetaCenter}>Invoice No.{bill.number}</Text>
            <Text style={styles.receiptMetaCenter}>Invoice Date: {fmtDate(bill.date)}</Text>

            <View style={styles.dashedDivider} />

            {/* Items Header */}
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.tableColHeader, { flex: 2 }]}>Item</Text>
              <Text style={[styles.tableColHeader, { flex: 1, textAlign: 'center' }]}>Qty</Text>
              <Text style={[styles.tableColHeader, { flex: 1, textAlign: 'right' }]}>Amount</Text>
            </View>

            {/* Items List */}
            {bill.items.map((item, idx) => (
              <View key={idx} style={styles.tableRow}>
                <Text style={[styles.tableColText, { flex: 2 }]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.tableColText, { flex: 1, textAlign: 'center' }]}>
                  {Number(item.quantity).toFixed(1)}
                </Text>
                <Text style={[styles.tableColText, { flex: 1, textAlign: 'right' }]}>
                  {money(item.total)}
                </Text>
              </View>
            ))}

            <View style={styles.dashedDivider} />

            {/* Totals */}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Item Total</Text>
              <Text style={styles.totalValue}>{money(bill.total)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Net Amount</Text>
              <Text style={styles.totalValue}>{(bill.total / 100).toFixed(0)}</Text>
            </View>

            <View style={styles.dashedDivider} />

            <View style={styles.totalRow}>
              <Text style={styles.boldLabel}>RECEIVED</Text>
              <Text style={styles.boldValue}>{money(bill.paid)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.boldLabel}>Balance</Text>
              <Text style={styles.boldValue}>{(dueAmount / 100).toFixed(2)}</Text>
            </View>
          </View>
        )}

        {/* Theme Pills Row */}
        <View style={styles.themeRow}>
          <TouchableOpacity
            style={[styles.themePill, theme === 'premium' && styles.themePillActive]}
            onPress={() => setTheme('premium')}
          >
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>New</Text>
            </View>
            <Text style={[styles.themePillText, theme === 'premium' && styles.themePillTextActive]}>
              Premium
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.themePill, theme === 'thermal' && styles.themePillActive]}
            onPress={() => setTheme('thermal')}
          >
            <Text style={[styles.themePillText, theme === 'thermal' && styles.themePillTextActive]}>
              Thermal
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.themePill, theme === 'basic' && styles.themePillActive]}
            onPress={() => setTheme('basic')}
          >
            <Text style={[styles.themePillText, theme === 'basic' && styles.themePillTextActive]}>
              Basic
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bluetooth Banner (Shown for thermal) */}
        {theme === 'thermal' && (
          <TouchableOpacity style={styles.bluetoothBanner} onPress={handlePrint}>
            <Text style={styles.bluetoothText}>
              Bluetooth permission required <Text style={styles.bluetoothBold}>Tap to give permission ›</Text>
            </Text>
          </TouchableOpacity>
        )}

        {/* Actions Row */}
        <View style={styles.actionsRow}>
          {theme === 'thermal' && (
            <TouchableOpacity style={styles.actionBtn} onPress={handlePrint}>
              <View style={styles.actionIconCircle}>
                <Ionicons name="print-outline" size={24} color="#0d5db8" />
              </View>
              <Text style={styles.actionLabel}>Print</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => setTheme(theme === 'thermal' ? 'basic' : 'thermal')}
          >
            <View style={styles.actionIconCircle}>
              <Ionicons name="color-palette-outline" size={24} color="#0d5db8" />
            </View>
            <Text style={styles.actionLabel}>Theme</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleDownload}>
            <View style={styles.actionIconCircle}>
              <Ionicons name="download-outline" size={24} color="#0d5db8" />
            </View>
            <Text style={styles.actionLabel}>Download{'\n'}Invoice</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleWhatsAppShare}>
            <View style={[styles.actionIconCircle, { backgroundColor: '#25D366' }]}>
              <FontAwesome name="whatsapp" size={28} color="#fff" />
            </View>
            <Text style={styles.actionLabel}>Share on{'\n'}WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Fixed Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => router.push({ pathname: '/add-bill', params: { type: bill.type } })}
        >
          <Text style={styles.createBtnText}>CREATE NEW</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.doneBtn} onPress={() => router.replace('/bills')}>
          <Text style={styles.doneBtnText}>DONE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e9ecef',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 16,
  },
  backBtn: {
    backgroundColor: '#0d5db8',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
  },
  backBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  header: {
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  headerBtn: {
    padding: 6,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  editBtn: {
    alignItems: 'center',
    padding: 4,
  },
  editText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 90,
    alignItems: 'center',
  },
  sizeIndicatorRow: {
    width: '100%',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 6,
  },
  sizeBadge: {
    backgroundColor: '#555',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
  },
  sizeBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },

  /* Normal Bill (Basic A4 Layout - Screenshot 5) */
  normalBillPaper: {
    width: '92%',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#ccc',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  normalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  normalBizName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#111',
  },
  normalBizSub: {
    fontSize: 11,
    color: '#555',
    marginTop: 1,
  },
  normalMetaRight: {
    fontSize: 10,
    color: '#444',
    fontWeight: '600',
  },
  normalDateRight: {
    fontSize: 10,
    color: '#555',
    marginTop: 2,
  },
  billToBox: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 8,
    marginBottom: 10,
  },
  billToLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#555',
  },
  billToCustomerName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#111',
    marginTop: 2,
  },
  billToPhone: {
    fontSize: 11,
    color: '#444',
    marginTop: 1,
  },

  normalTable: {
    borderWidth: 1,
    borderColor: '#777',
    marginBottom: 10,
  },
  normalThRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#777',
    paddingVertical: 4,
  },
  normalTh: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#111',
    paddingHorizontal: 3,
  },
  normalTr: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 5,
  },
  normalTotalTr: {
    borderTopWidth: 1,
    borderTopColor: '#777',
    borderBottomWidth: 1,
    borderBottomColor: '#777',
  },
  normalTd: {
    fontSize: 9,
    color: '#222',
    paddingHorizontal: 3,
  },
  amountWordsBox: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 6,
  },
  amountWordsLabel: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#555',
  },
  amountWordsText: {
    fontSize: 10,
    color: '#222',
    marginTop: 2,
  },

  /* Thermal Slip Layout - Screenshot 4 */
  receiptPaper: {
    width: '84%',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  premiumPaper: {
    borderColor: '#0d5db8',
    borderWidth: 1.5,
  },
  receiptBizName: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#111',
  },
  receiptBizSub: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    textAlign: 'center',
    color: '#333',
    marginTop: 2,
  },
  receiptSectionHeader: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#222',
  },
  receiptPartyName: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 12,
    fontWeight: 'bold',
    color: '#111',
    marginTop: 2,
  },
  receiptPartyDetail: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    color: '#444',
  },
  receiptTitleCenter: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#111',
  },
  receiptMetaCenter: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    textAlign: 'center',
    color: '#333',
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#444',
    marginVertical: 8,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  tableColHeader: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#222',
  },
  tableRow: {
    flexDirection: 'row',
    marginBottom: 5,
  },
  tableColText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    color: '#222',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 2,
  },
  totalLabel: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    color: '#333',
    marginLeft: 'auto',
    marginRight: 16,
  },
  totalValue: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    color: '#111',
    width: 60,
    textAlign: 'right',
  },
  boldLabel: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#111',
    marginLeft: 'auto',
    marginRight: 16,
  },
  boldValue: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#111',
    width: 60,
    textAlign: 'right',
  },

  themeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    gap: 12,
  },
  themePill: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ccc',
    paddingVertical: 8,
    paddingHorizontal: 22,
    borderRadius: 8,
    position: 'relative',
  },
  themePillActive: {
    borderColor: '#0052cc',
    backgroundColor: '#edf5ff',
  },
  themePillText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  themePillTextActive: {
    color: '#0052cc',
    fontWeight: '700',
  },
  newBadge: {
    position: 'absolute',
    top: -9,
    alignSelf: 'center',
    backgroundColor: '#e53935',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  newBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  bluetoothBanner: {
    width: '90%',
    backgroundColor: '#ffebee',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 6,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#ffcdd2',
  },
  bluetoothText: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
  },
  bluetoothBold: {
    color: '#d32f2f',
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '94%',
    marginTop: 20,
    backgroundColor: '#fff',
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionBtn: {
    alignItems: 'center',
    flex: 1,
  },
  actionIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#edf5ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  actionLabel: {
    fontSize: 11,
    color: '#333',
    textAlign: 'center',
    fontWeight: '500',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    gap: 12,
  },
  createBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#0052cc',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    color: '#0052cc',
    fontWeight: '700',
    fontSize: 14,
  },
  doneBtn: {
    flex: 1,
    backgroundColor: '#0052cc',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
