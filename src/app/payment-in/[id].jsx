import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Linking,
  Platform,
  StatusBar,
} from 'react-native';
import { Stack, useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet } from '../../api';
import { openWhatsAppSearch } from '../../whatsappHelper';

const money = (paise) => {
  const v = Math.abs(paise || 0) / 100;
  return `₹ ${Number.isInteger(v) ? v : v.toFixed(2)}`;
};

const initials = (name) => {
  if (!name) return 'K';
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase();
};

export default function PaymentInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;
  const { id, number = '4', partyName = 'Kahan', amount = '30000', invoiceNo = '5', mode = 'CASH' } =
    useLocalSearchParams();

  const [profile, setProfile] = useState(null);

  useEffect(() => {
    apiGet('/auth/profile')
      .then((d) => setProfile(d.user))
      .catch(() => { });
  }, []);

  const storeName = profile?.businessName || 'My Business';
  const amountPaise = Number(amount) || 30000;
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const dateTimeFormatted = `${timeStr} ${dateStr}`;

  const handleShare = async () => {
    const shareText =
      `*PAYMENT RECEIPT*\n` +
      `From: ${storeName}\n` +
      `Received from: ${partyName}\n` +
      `Amount: ₹${(amountPaise / 100).toFixed(0)} (${mode})\n` +
      `Date: ${dateTimeFormatted}\n` +
      `Adjusted Invoice: #${invoiceNo}\n\n` +
      `Thank you for the payment!`;

    openWhatsAppSearch(shareText);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Blue Header with Bezel Safe Area Padding */}
      <View style={[styles.header, { paddingTop: topPadding, height: 56 + topPadding }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment In #{number}</Text>
      </View>

      <View style={styles.content}>
        {/* White Card */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(partyName)}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.partyName}>{partyName}</Text>
              <Text style={styles.dateTime}>{dateTimeFormatted}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.amountText}>{money(amountPaise)}</Text>
              <Text style={styles.modeText}>{mode}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.adjustedLabel}>Adjusted Invoices</Text>
          <View style={styles.invoiceRow}>
            <Text style={styles.invoiceNo}>#{invoiceNo}</Text>
            <Text style={styles.invoiceAmount}>{money(amountPaise)}</Text>
          </View>
        </View>
      </View>

      {/* Bottom Share Button */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
          <Ionicons name="share-social" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.shareBtnText}>SHARE</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f3f6',
  },
  header: {
    height: 60,
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    padding: 6,
    marginRight: 12,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0a3871',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  partyName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },
  dateTime: {
    fontSize: 12,
    color: '#777',
    marginTop: 2,
  },
  amountText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1b8a5a',
  },
  modeText: {
    fontSize: 11,
    color: '#555',
    fontWeight: '600',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 14,
  },
  adjustedLabel: {
    fontSize: 12,
    color: '#777',
    marginBottom: 8,
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceNo: {
    fontSize: 14,
    color: '#222',
    fontWeight: '600',
  },
  invoiceAmount: {
    fontSize: 14,
    color: '#222',
    fontWeight: '600',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  shareBtn: {
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
  },
  shareBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.5,
  },
});
