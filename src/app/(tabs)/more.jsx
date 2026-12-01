import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  StatusBar,
  Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { removeToken, getShopName } from '../../storage';
import { apiGet } from '../../api';
import { imageUrl } from '../../config';

export default function MoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  const [profile, setProfile] = useState(null);
  const [localShopName, setLocalShopName] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(true);

  useFocusEffect(
    useCallback(() => {
      getShopName().then((n) => { if (n) setLocalShopName(n); }).catch(() => { });
      apiGet('/auth/profile')
        .then((data) => {
          if (data?.user) setProfile(data.user);
        })
        .catch(() => { });
    }, [])
  );

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await removeToken();
          router.replace('/login');
        },
      },
    ]);
  };

  const businessName =
    (profile?.businessName && profile.businessName !== 'My Business'
      ? profile.businessName
      : localShopName) ||
    profile?.businessName ||
    'My Business';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />
      {/* Blue Top Bar with Bezel Safe Area Padding */}
      <View style={[styles.topHeader, { paddingTop: topPadding, height: 60 + topPadding }]}>
        <TouchableOpacity
          style={[styles.bizHeaderLeft, { flex: 1 }]}
          onPress={() => router.push('/book-profile')}
        >
          <Ionicons name="book" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.bizHeaderTitle} numberOfLines={1}>{businessName}</Text>
          <Ionicons name="pencil" size={14} color="#fff" style={{ marginLeft: 6 }} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={[styles.profileTopRow, { marginBottom: 0 }]}>
            <View style={styles.avatarCircle}>
              {profile?.profilePhoto ? (
                <Image
                  source={{ uri: imageUrl(profile.profilePhoto) }}
                  style={{ width: 44, height: 44, borderRadius: 22 }}
                />
              ) : (
                <Ionicons name="business" size={26} color="#fff" />
              )}
            </View>
            <Text style={styles.profileBizName}>{businessName}</Text>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => router.push('/book-profile')}
            >
              <Text style={styles.editBtnText}>Edit</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2x2 Grid of Feature Tiles */}
        <View style={styles.grid}>
          {/* Bills */}
          <TouchableOpacity
            style={styles.gridTile}
            onPress={() => router.push('/bills')}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#fce8e6' }]}>
              <Ionicons name="receipt-outline" size={26} color="#d93025" />
            </View>
            <Text style={styles.tileTitle}>Bills</Text>
          </TouchableOpacity>

          {/* Items */}
          <TouchableOpacity
            style={styles.gridTile}
            onPress={() => router.push('/items')}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#f3e8fd' }]}>
              <Ionicons name="cube-outline" size={26} color="#9334e6" />
            </View>
            <Text style={styles.tileTitle}>Items</Text>
          </TouchableOpacity>

          {/* Parties */}
          <TouchableOpacity
            style={styles.gridTile}
            onPress={() => router.push('/parties')}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#e8f0fe' }]}>
              <Ionicons name="people-outline" size={26} color="#1a73e8" />
            </View>
            <Text style={styles.tileTitle}>Parties</Text>
          </TouchableOpacity>

          {/* Reports */}
          <TouchableOpacity
            style={styles.gridTile}
            onPress={() => router.push('/reports')}
          >
            <View style={[styles.tileIconCircle, { backgroundColor: '#fff0d4' }]}>
              <Ionicons name="bar-chart-outline" size={26} color="#e37400" />
            </View>
            <Text style={styles.tileTitle}>Reports</Text>
          </TouchableOpacity>
        </View>

        {/* Settings Collapsible Section */}
        <View style={styles.settingsSection}>
          <TouchableOpacity
            style={styles.settingsHeader}
            onPress={() => setSettingsOpen(!settingsOpen)}
          >
            <Ionicons name="settings-outline" size={22} color="#0052cc" style={{ marginRight: 12 }} />
            <Text style={styles.settingsHeaderText}>Settings</Text>
            <Ionicons
              name={settingsOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#666"
            />
          </TouchableOpacity>

          {settingsOpen && (
            <View style={styles.settingsContent}>
              <TouchableOpacity
                style={styles.settingsItem}
                onPress={() => router.push('/sms-settings')}
              >
                <Text style={styles.settingsItemText}>SMS Settings</Text>
                <Ionicons name="chevron-forward" size={18} color="#999" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingsItem}
                onPress={() => router.push('/payment-settings')}
              >
                <Text style={styles.settingsItemText}>Payment Settings</Text>
                <Ionicons name="chevron-forward" size={18} color="#999" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Logout */}
        <View style={styles.extraSection}>
          <TouchableOpacity style={styles.extraRow} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color="#c0392b" style={{ marginRight: 12 }} />
            <Text style={[styles.extraRowText, { color: '#c0392b', fontWeight: '600' }]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  topHeader: {
    height: 60,
    backgroundColor: '#0052cc',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  bizHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bizHeaderTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  coinsBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    position: 'relative',
  },
  coinIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  coinsText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  redDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#ff3b30',
  },
  scroll: {
    padding: 12,
    paddingBottom: 30,
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0052cc',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  profileBizName: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: '#111',
  },
  editBtn: {
    borderWidth: 1,
    borderColor: '#0052cc',
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 14,
  },
  editBtnText: {
    color: '#0052cc',
    fontSize: 12,
    fontWeight: '700',
  },
  strengthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  strengthText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  strengthWeak: {
    color: '#d32f2f',
    fontWeight: '700',
  },
  strengthPercent: {
    fontSize: 13,
    color: '#d32f2f',
    fontWeight: '700',
  },
  progressBg: {
    height: 4,
    backgroundColor: '#eee',
    borderRadius: 2,
    marginBottom: 14,
  },
  progressFill: {
    height: 4,
    backgroundColor: '#d32f2f',
    borderRadius: 2,
  },
  cardBanner: {
    backgroundColor: '#1976d2',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardBannerTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    marginBottom: 8,
  },
  proceedBtn: {
    backgroundColor: '#fff',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  proceedBtnText: {
    color: '#111',
    fontWeight: '700',
    fontSize: 11,
  },
  miniCard: {
    width: 76,
    height: 52,
    backgroundColor: '#fff',
    borderRadius: 4,
    transform: [{ rotate: '6deg' }],
    padding: 5,
  },
  miniCardTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#333',
  },
  miniCardSub: {
    fontSize: 6,
    color: '#777',
  },
  miniCardLine: {
    height: 2,
    backgroundColor: '#ddd',
    marginTop: 6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  gridTile: {
    width: '48.5%',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  tileIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  tileTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#222',
    textAlign: 'center',
  },
  settingsSection: {
    backgroundColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  settingsHeaderText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0052cc',
  },
  settingsContent: {
    paddingLeft: 46,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  settingsItemText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  extraSection: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 10,
    overflow: 'hidden',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  extraRowText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
});
