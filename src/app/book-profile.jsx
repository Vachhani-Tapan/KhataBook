import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  StatusBar,
  Image,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { apiGet, apiPut, apiUpload } from '../api';
import { imageUrl } from '../config';

const isServerPath = (p) => p && (p.startsWith('/uploads') || p.startsWith('/api/'));

export default function BookProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('My Business');
  const [businessAddress, setBusinessAddress] = useState('Kalol 382725');
  const [businessCategory, setBusinessCategory] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);

  // Edit Modal State
  const [editModal, setEditModal] = useState({ visible: false, title: '', key: '', value: '' });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await apiGet('/auth/profile');
      if (data?.user) {
        setName(data.user.name || '');
        setPhone(data.user.phone || '');
        setBusinessName(data.user.businessName || 'My Business');
        setBusinessAddress(data.user.businessAddress || 'Kalol 382725');
        setBusinessCategory(data.user.businessCategory || '');
        setBusinessType(data.user.businessType || '');
        setProfilePhoto(data.user.profilePhoto || null);
      }
    } catch (e) {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  };

  const pickFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Allow gallery access to add a photo');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setProfilePhoto(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permission needed', 'Allow camera access to take a photo');
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setProfilePhoto(result.assets[0].uri);
    }
  };

  const handlePhoto = () => {
    const buttons = [
      { text: 'Camera', onPress: takePhoto },
      { text: 'Gallery', onPress: pickFromGallery },
    ];
    if (profilePhoto) {
      buttons.push({ text: 'Remove photo', style: 'destructive', onPress: () => setProfilePhoto(null) });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile Photo', 'Choose an option', buttons);
  };

  const handleSaveModal = () => {
    const { key, value } = editModal;
    if (key === 'name') setName(value);
    if (key === 'phone') setPhone(value);
    if (key === 'businessName') setBusinessName(value);
    if (key === 'businessAddress') setBusinessAddress(value);
    if (key === 'businessCategory') setBusinessCategory(value);
    if (key === 'businessType') setBusinessType(value);
    setEditModal({ visible: false, title: '', key: '', value: '' });
  };

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      let photoPath = '';
      if (profilePhoto) {
        photoPath = isServerPath(profilePhoto) ? profilePhoto : (await apiUpload('/upload', profilePhoto)).url;
      }

      await apiPut('/auth/profile', {
        name,
        phone,
        businessName,
        businessAddress,
        businessCategory,
        businessType,
        profilePhoto: photoPath,
      });
      Alert.alert('Success', 'Business Profile updated successfully!');
      router.back();
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  // Calculate profile strength
  const filledFields = [name, phone, businessName, businessAddress, businessCategory, businessType].filter(Boolean).length;
  const strengthPercent = Math.min(100, Math.round((filledFields / 6) * 100)) || 17;
  const photoSource = profilePhoto ? (isServerPath(profilePhoto) ? imageUrl(profilePhoto) : profilePhoto) : null;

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

      {/* Blue Header with Bezel Safe Area Padding */}
      <View style={[styles.header, { paddingTop: topPadding, height: 56 + topPadding }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Profile Avatar with Photo button */}
        <View style={styles.avatarSection}>
          <TouchableOpacity style={styles.avatarCircle} onPress={handlePhoto} activeOpacity={0.8}>
            {photoSource ? (
              <Image source={{ uri: photoSource }} style={styles.avatarImage} />
            ) : (
              <Ionicons name="person" size={54} color="#b0b7c3" />
            )}
            <TouchableOpacity style={styles.cameraBadge} onPress={handlePhoto}>
              <Ionicons name="camera" size={16} color="#fff" />
            </TouchableOpacity>
          </TouchableOpacity>
          <TouchableOpacity onPress={handlePhoto}>
            <Text style={styles.addPhotoText}>{photoSource ? 'Change photo' : 'Add photo'}</Text>
          </TouchableOpacity>
        </View>

        {/* Profile Strength */}
        <View style={styles.strengthRow}>
          <Text style={styles.strengthLabel}>
            Profile strength : <Text style={styles.strengthValue}>{strengthPercent >= 80 ? 'Strong' : 'Weak'}</Text>
          </Text>
          <Text style={styles.strengthPercent}>{strengthPercent}%</Text>
        </View>
        <View style={[styles.progressBarBg, { marginBottom: 14 }]}>
          <View style={[styles.progressBarFill, { width: `${strengthPercent}%` }]} />
        </View>

        {/* Section 1: Personal Info */}
        <Text style={styles.sectionHeader}>Personal Info</Text>
        <View style={styles.infoCard}>
          {/* Name */}
          <TouchableOpacity
            style={styles.infoRow}
            onPress={() => setEditModal({ visible: true, title: 'Your Name', key: 'name', value: name })}
          >
            <Ionicons name="person-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Name</Text>
              {name ? <Text style={styles.fieldValue}>{name}</Text> : null}
            </View>
            <View style={styles.actionPill}>
              <Text style={styles.actionPillText}>{name ? 'Edit' : 'Add Details'}</Text>
            </View>
          </TouchableOpacity>

          {/* Registered number */}
          <View style={styles.infoRow}>
            <Ionicons name="call-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Registered number</Text>
              <Text style={styles.fieldValue}>{phone || '9227093044'}</Text>
            </View>
          </View>

          {/* Business name */}
          <TouchableOpacity
            style={styles.infoRow}
            onPress={() =>
              setEditModal({ visible: true, title: 'Business Name', key: 'businessName', value: businessName })
            }
          >
            <Ionicons name="storefront-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Business name</Text>
              <Text style={styles.fieldValue}>{businessName}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Section 2: Business Info */}
        <Text style={styles.sectionHeader}>Business info</Text>
        <View style={styles.infoCard}>
          {/* Business address */}
          <TouchableOpacity
            style={styles.infoRow}
            onPress={() =>
              setEditModal({ visible: true, title: 'Business Address', key: 'businessAddress', value: businessAddress })
            }
          >
            <Ionicons name="location-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Business address</Text>
              <Text style={styles.fieldValue}>{businessAddress || 'Kalol 382725'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#999" />
          </TouchableOpacity>

          {/* Business Category */}
          <TouchableOpacity
            style={styles.infoRow}
            onPress={() =>
              setEditModal({
                visible: true,
                title: 'Business Category',
                key: 'businessCategory',
                value: businessCategory,
              })
            }
          >
            <Ionicons name="copy-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Business Category</Text>
              {businessCategory ? <Text style={styles.fieldValue}>{businessCategory}</Text> : null}
            </View>
            <View style={styles.actionPill}>
              <Text style={styles.actionPillText}>{businessCategory ? 'Edit' : 'Add Details'}</Text>
            </View>
          </TouchableOpacity>

          {/* Business Type */}
          <TouchableOpacity
            style={styles.infoRow}
            onPress={() =>
              setEditModal({ visible: true, title: 'Business Type', key: 'businessType', value: businessType })
            }
          >
            <Ionicons name="pricetag-outline" size={20} color="#666" style={styles.rowIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Business Type</Text>
              {businessType ? <Text style={styles.fieldValue}>{businessType}</Text> : null}
            </View>
            <View style={styles.actionPill}>
              <Text style={styles.actionPillText}>{businessType ? 'Edit' : 'Add Details'}</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Save button */}
        <TouchableOpacity style={styles.saveAllBtn} onPress={handleSaveAll} disabled={saving}>
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveAllBtnText}>SAVE CHANGES</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Field Modal */}
      <Modal visible={editModal.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Edit {editModal.title}</Text>
            <TextInput
              style={[styles.modalInput, { color: '#111' }]}
              value={editModal.value}
              onChangeText={(text) => setEditModal({ ...editModal, value: text })}
              placeholder={`Enter ${editModal.title}`}
              placeholderTextColor="#777"
              autoFocus
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setEditModal({ visible: false, title: '', key: '', value: '' })}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalOkBtn} onPress={handleSaveModal}>
                <Text style={styles.modalOkText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f9fa',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    marginVertical: 14,
  },
  avatarCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f3f6',
    position: 'relative',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 42,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#0052cc',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  addPhotoText: {
    color: '#0052cc',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  strengthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  strengthLabel: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
  strengthValue: {
    color: '#d32f2f',
    fontWeight: '700',
  },
  strengthPercent: {
    fontSize: 13,
    color: '#d32f2f',
    fontWeight: '700',
  },
  progressBarBg: {
    height: 4,
    backgroundColor: '#eee',
    borderRadius: 2,
    marginBottom: 16,
  },
  progressBarFill: {
    height: 4,
    backgroundColor: '#d32f2f',
    borderRadius: 2,
  },
  promoBanner: {
    backgroundColor: '#1976d2',
    borderRadius: 8,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  promoTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    marginBottom: 10,
  },
  proceedBtn: {
    backgroundColor: '#fff',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  proceedBtnText: {
    color: '#111',
    fontWeight: '700',
    fontSize: 12,
  },
  cardGraphic: {
    width: 90,
    height: 60,
    backgroundColor: '#fff',
    borderRadius: 4,
    transform: [{ rotate: '6deg' }],
    padding: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  mockCard: {
    flex: 1,
  },
  mockCardTitle: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#333',
  },
  mockCardSub: {
    fontSize: 7,
    color: '#888',
    marginTop: 2,
  },
  mockCardLine: {
    height: 2,
    backgroundColor: '#e0e0e0',
    marginTop: 8,
  },
  sectionHeader: {
    fontSize: 12,
    color: '#888',
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 10,
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e8ecef',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f3f6',
  },
  rowIcon: {
    marginRight: 14,
  },
  fieldLabel: {
    fontSize: 12,
    color: '#777',
  },
  fieldValue: {
    fontSize: 14,
    color: '#111',
    fontWeight: '600',
    marginTop: 2,
  },
  actionPill: {
    borderWidth: 1,
    borderColor: '#0052cc',
    borderRadius: 14,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  actionPillText: {
    color: '#0052cc',
    fontSize: 11,
    fontWeight: '600',
  },
  saveAllBtn: {
    backgroundColor: '#0052cc',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 14,
  },
  saveAllBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    marginBottom: 14,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 10,
    fontSize: 14,
    marginBottom: 18,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalCancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  modalCancelText: {
    color: '#666',
    fontWeight: '600',
  },
  modalOkBtn: {
    backgroundColor: '#0052cc',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  modalOkText: {
    color: '#fff',
    fontWeight: '700',
  },
});
