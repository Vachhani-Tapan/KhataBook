import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  StatusBar,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { scanFromURLAsync } from 'expo-camera';
import { File, Paths } from 'expo-file-system';
import { apiGet, apiPut, apiUpload } from '../api';
import { imageUrl } from '../config';

const isServerPath = (p) => p && (p.startsWith('/uploads') || p.startsWith('/api/') || p.startsWith('http'));

export default function PaymentSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  const [loading, setLoading] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [qrCode, setQrCode] = useState(null);
  const [businessName, setBusinessName] = useState('My Business');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await apiGet('/auth/profile');
      if (data?.user) {
        if (data.user.paymentQrCode) setQrCode(data.user.paymentQrCode);
        if (data.user.businessName) setBusinessName(data.user.businessName);
      }
    } catch (e) {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  };

  const pickQrFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return Alert.alert('Permission needed', 'Allow gallery access to select your Payment QR Code');
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });
    if (result.canceled) return;

    const uri = result.assets[0].uri;
    try {
      setExtracting(true);
      const detected = await scanFromURLAsync(uri, ['qr']);
      if (!detected || detected.length === 0 || !detected[0]?.data) {
        Alert.alert('No QR Found', 'No QR code was found in the selected image. Please select a valid QR code image.');
        return;
      }

      const qrData = detected[0].data;
      const cleanQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=12&data=${encodeURIComponent(qrData)}`;
      try {
        const destFile = new File(Paths.cache, `upi_qr_${Date.now()}.png`);
        const downloaded = await File.downloadFileAsync(cleanQrUrl, destFile, { idempotent: true });
        setQrCode(downloaded.uri);
      } catch (dlErr) {
        // Fallback if offline
        setQrCode(uri);
      }
    } catch (err) {
      Alert.alert('No QR Found', 'Could not detect a valid QR code in this image. Please select a clear QR code image.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      let qrPath = '';
      if (qrCode) {
        qrPath = isServerPath(qrCode) ? qrCode : (await apiUpload('/upload', qrCode)).url;
      }

      await apiPut('/auth/profile', { paymentQrCode: qrPath });
      Alert.alert('Saved', 'Payment QR Code saved successfully!');
      router.back();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save Payment Settings');
    } finally {
      setSaving(false);
    }
  };

  const qrSource = qrCode ? (isServerPath(qrCode) ? imageUrl(qrCode) : qrCode) : null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0052cc" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" backgroundColor="#0052cc" translucent />

      {/* Header */}
      <View style={[styles.header, { paddingTop: topPadding, height: 56 + topPadding }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Payment Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>UPI Payment QR Code</Text>
          <Text style={styles.cardSub}>
            Upload your store&apos;s UPI QR Code from gallery so customers can scan and pay {businessName} directly.
          </Text>

          <TouchableOpacity style={styles.qrBox} onPress={pickQrFromGallery} activeOpacity={0.8} disabled={extracting}>
            {extracting ? (
              <View style={styles.qrPlaceholder}>
                <ActivityIndicator size="large" color="#0052cc" />
                <Text style={styles.qrPlaceholderText}>Extracting QR Code...</Text>
              </View>
            ) : qrSource ? (
              <Image source={{ uri: qrSource }} style={styles.qrImage} resizeMode="contain" />
            ) : (
              <View style={styles.qrPlaceholder}>
                <Ionicons name="qr-code-outline" size={64} color="#0052cc" />
                <Text style={styles.qrPlaceholderText}>No QR Code added yet</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.galleryBtn} onPress={pickQrFromGallery}>
            <Ionicons name="images-outline" size={20} color="#0052cc" style={{ marginRight: 8 }} />
            <Text style={styles.galleryBtnText}>
              {qrSource ? 'Change QR Code from Gallery' : 'Add QR Code from Gallery'}
            </Text>
          </TouchableOpacity>

          {qrSource && (
            <TouchableOpacity style={styles.removeBtn} onPress={() => setQrCode(null)}>
              <Ionicons name="trash-outline" size={18} color="#c0392b" style={{ marginRight: 6 }} />
              <Text style={styles.removeBtnText}>Remove QR Code</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Footer Save */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>SAVE</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6f8',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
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
  scroll: {
    padding: 16,
    paddingBottom: 90,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111',
    marginBottom: 6,
  },
  cardSub: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  qrBox: {
    width: 220,
    height: 220,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#b8d4ff',
    backgroundColor: '#f7faff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 18,
  },
  qrImage: {
    width: '100%',
    height: '100%',
  },
  qrPlaceholder: {
    alignItems: 'center',
    padding: 16,
  },
  qrPlaceholderText: {
    marginTop: 10,
    fontSize: 13,
    color: '#555',
    fontWeight: '500',
  },
  galleryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#0052cc',
    backgroundColor: '#edf5ff',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '100%',
  },
  galleryBtnText: {
    color: '#0052cc',
    fontSize: 14,
    fontWeight: '700',
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 6,
  },
  removeBtnText: {
    color: '#c0392b',
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  saveBtn: {
    backgroundColor: '#0052cc',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
