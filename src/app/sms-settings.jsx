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
  Platform,
  StatusBar,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet, apiPut } from '../api';
import { DEFAULT_SMS_TEMPLATE, buildSmsMessage } from '../whatsappHelper';

const PLACEHOLDERS = ['{amount}', '{balance}', '{date}', '{businessName}', '{partyName}'];

export default function SmsSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : insets.top;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [senderType, setSenderType] = useState('my_number'); // 'my_number' | 'khatabook_sms'
  const [simCard, setSimCard] = useState('Default');
  const [businessName, setBusinessName] = useState('My Business');
  const [smsTemplate, setSmsTemplate] = useState(DEFAULT_SMS_TEMPLATE);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await apiGet('/auth/profile');
      if (data?.user) {
        if (data.user.smsSenderType) setSenderType(data.user.smsSenderType);
        if (data.user.simCard) setSimCard(data.user.simCard);
        if (data.user.businessName) setBusinessName(data.user.businessName);
        if (data.user.smsTemplate && data.user.smsTemplate.trim()) {
          setSmsTemplate(data.user.smsTemplate);
        }
      }
    } catch (e) {
      // Keep defaults
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await apiPut('/auth/profile', {
        smsSenderType: senderType,
        simCard,
        smsTemplate: smsTemplate.trim() || DEFAULT_SMS_TEMPLATE,
      });
      Alert.alert('Saved', 'SMS settings saved successfully!');
      router.back();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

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

      {/* Header with Bezel Safe Area Padding */}
      <View style={[styles.header, { paddingTop: topPadding, height: 56 + topPadding }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>SMS Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Send SMS from title */}
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>Send SMS from:</Text>
          <Ionicons name="information-circle-outline" size={18} color="#666" style={{ marginLeft: 6 }} />
        </View>

        {/* Radio Pill Selector */}
        <View style={styles.selectorCard}>
          <TouchableOpacity
            style={[styles.selectorPill, senderType === 'my_number' && styles.selectorPillActive]}
            onPress={() => setSenderType('my_number')}
          >
            <Ionicons
              name="phone-portrait-outline"
              size={18}
              color={senderType === 'my_number' ? '#0052cc' : '#555'}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.selectorPillText, senderType === 'my_number' && styles.selectorPillTextActive]}>
              My Number
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectorPill, senderType === 'khatabook_sms' && styles.selectorPillActive]}
            onPress={() => setSenderType('khatabook_sms')}
          >
            <Ionicons
              name="book"
              size={18}
              color={senderType === 'khatabook_sms' ? '#d32f2f' : '#888'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={[
                styles.selectorPillText,
                senderType === 'khatabook_sms' && { color: '#d32f2f', fontWeight: '700' },
              ]}
            >
              Khatabook SMS
            </Text>
          </TouchableOpacity>
        </View>

        {/* Select SIM Card */}
        <TouchableOpacity
          style={styles.simCardRow}
          onPress={() =>
            Alert.alert('Select SIM Card', 'Choose SIM card for sending SMS', [
              { text: 'Default (SIM 1)', onPress: () => setSimCard('Default (SIM 1)') },
              { text: 'SIM 2', onPress: () => setSimCard('SIM 2') },
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        >
          <Ionicons name="newspaper-outline" size={20} color="#555" style={{ marginRight: 10 }} />
          <Text style={styles.simLabel}>Select SIM card for SMS</Text>
          <View style={styles.simValueBox}>
            <Text style={styles.simValueText}>{simCard}</Text>
            <Ionicons name="chevron-down" size={16} color="#0052cc" style={{ marginLeft: 4 }} />
          </View>
        </TouchableOpacity>

        {/* Benefits Header */}
        <Text style={styles.benefitsHeader}>Benefits:</Text>

        {/* Benefits List */}
        <View style={styles.benefitsList}>
          <View style={styles.benefitItem}>
            <Ionicons name="checkmark-circle" size={20} color="#0052cc" style={styles.benefitIcon} />
            <Text style={styles.benefitText}>SMS automatically sent with each entry</Text>
          </View>
          <View style={styles.benefitItem}>
            <Ionicons name="checkmark-circle" size={20} color="#0052cc" style={styles.benefitIcon} />
            <Text style={styles.benefitText}>Customer receives SMS from your trusted number</Text>
          </View>
          <View style={styles.benefitItem}>
            <Ionicons name="checkmark-circle" size={20} color="#0052cc" style={styles.benefitIcon} />
            <Text style={styles.benefitText}>Complete details with SMS - entry & balance</Text>
          </View>
        </View>

        {/* Edit SMS Message Template */}
        <View style={styles.templateHeaderRow}>
          <Text style={styles.benefitsHeader}>Edit SMS Message:</Text>
          <TouchableOpacity onPress={() => setSmsTemplate(DEFAULT_SMS_TEMPLATE)}>
            <Text style={styles.resetText}>Reset Default</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.templateInput}
          multiline
          textAlignVertical="top"
          placeholder="Enter custom SMS message..."
          placeholderTextColor="#777"
          value={smsTemplate}
          onChangeText={setSmsTemplate}
        />
        <Text style={styles.varHint}>Tap to insert variable:</Text>
        <View style={styles.varRow}>
          {PLACEHOLDERS.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={styles.varChip}
              onPress={() => setSmsTemplate((prev) => (prev ? `${prev} ${tag}` : tag))}
            >
              <Text style={styles.varChipText}>{tag}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sample Preview Card */}
        <View style={styles.sampleContainer}>
          {/* Sample diagonal banner */}
          <View style={styles.sampleBanner}>
            <Text style={styles.sampleBannerText}>Sample</Text>
          </View>

          {/* Sample Inner Header */}
          <View style={styles.sampleHeader}>
            <Ionicons name="arrow-back" size={18} color="#222" style={{ marginRight: 8 }} />
            <Text style={styles.sampleBizName}>{businessName}</Text>
          </View>

          <Text style={styles.sampleDate}>Sunday, 29 Nov, 02:14 PM</Text>

          {/* Chat bubble */}
          <View style={styles.smsBubble}>
            <Text style={styles.bubbleText}>
              {buildSmsMessage({
                template: smsTemplate,
                amount: 200,
                balance: 200,
                date: '03 Apr',
                businessName,
                partyName: 'Customer',
              })}
            </Text>
          </View>

          {/* Limit footer */}
          <View style={styles.limitRow}>
            <Text style={styles.limitText}>Max SMS Limit: As per your mobile plan</Text>
            <Ionicons name="information-circle-outline" size={16} color="#444" style={{ marginLeft: 4 }} />
          </View>
        </View>
      </ScrollView>

      {/* Save Button */}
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
    backgroundColor: '#fff',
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
    paddingBottom: 90,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
  },
  selectorCard: {
    backgroundColor: '#eee',
    borderRadius: 8,
    padding: 4,
    flexDirection: 'row',
    marginBottom: 16,
  },
  selectorPill: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 6,
  },
  selectorPillActive: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  selectorPillText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  selectorPillTextActive: {
    color: '#0052cc',
    fontWeight: '700',
  },
  simCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 20,
  },
  simLabel: {
    flex: 1,
    fontSize: 14,
    color: '#333',
  },
  simValueBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  simValueText: {
    fontSize: 14,
    color: '#0052cc',
    fontWeight: '600',
  },
  benefitsHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
    marginBottom: 12,
  },
  benefitsList: {
    marginBottom: 22,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  benefitIcon: {
    marginRight: 10,
  },
  benefitText: {
    fontSize: 13,
    color: '#444',
    flex: 1,
  },
  templateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resetText: {
    fontSize: 13,
    color: '#0052cc',
    fontWeight: '600',
    marginBottom: 12,
  },
  templateInput: {
    borderWidth: 1,
    borderColor: '#d0dbe9',
    borderRadius: 8,
    backgroundColor: '#fafafa',
    padding: 12,
    fontSize: 14,
    color: '#111',
    minHeight: 100,
    lineHeight: 20,
    marginBottom: 8,
  },
  varHint: {
    fontSize: 11,
    color: '#666',
    marginBottom: 6,
  },
  varRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 18,
  },
  varChip: {
    backgroundColor: '#edf5ff',
    borderWidth: 1,
    borderColor: '#b8d4ff',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  varChipText: {
    fontSize: 11,
    color: '#0052cc',
    fontWeight: '600',
  },
  sampleContainer: {
    backgroundColor: '#ebf2fc',
    borderRadius: 8,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 6,
  },
  sampleBanner: {
    position: 'absolute',
    top: 8,
    left: -24,
    backgroundColor: '#0052cc',
    paddingVertical: 3,
    paddingHorizontal: 26,
    transform: [{ rotate: '-45deg' }],
  },
  sampleBannerText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  sampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 26,
    marginBottom: 6,
  },
  sampleBizName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#222',
  },
  sampleDate: {
    fontSize: 11,
    color: '#777',
    textAlign: 'center',
    marginVertical: 8,
  },
  smsBubble: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#d0dbe9',
    marginBottom: 14,
  },
  bubbleText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 20,
  },
  limitRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
  },
  limitText: {
    fontSize: 12,
    color: '#555',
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
