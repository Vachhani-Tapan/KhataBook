import { Linking, Alert, Platform } from 'react-native';

/**
 * Normalizes phone numbers to standard international format (defaults to India +91)
 */
export function formatWhatsAppNumber(rawPhone) {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/\D/g, '');
  digits = digits.replace(/^0+/, ''); // strip leading zero(s)
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits;
}

/**
 * Opens direct chat with customer on WhatsApp using official universal endpoint
 */
export async function openWhatsAppDirect(phone, message) {
  const formatted = formatWhatsAppNumber(phone);
  const encodedMsg = encodeURIComponent(message);

  if (!formatted) {
    return openWhatsAppSearch(message);
  }

  // Official universal WhatsApp chat URL
  const directUrl = `https://api.whatsapp.com/send?phone=${formatted}&text=${encodedMsg}`;
  const schemeUrl = `whatsapp://send?phone=${formatted}&text=${encodedMsg}`;

  try {
    await Linking.openURL(directUrl);
  } catch (err) {
    try {
      await Linking.openURL(schemeUrl);
    } catch (e2) {
      openWhatsAppSearch(message);
    }
  }
}

/**
 * Opens WhatsApp Contact Picker / Search screen with the message pre-filled
 */
export async function openWhatsAppSearch(message) {
  const waSearchUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(waSearchUrl);
  } catch (err) {
    Alert.alert('WhatsApp Not Installed', 'Could not open WhatsApp on this device.');
  }
}

/**
 * Directly opens Native SMS / Messenger App without triggering Truecaller or WhatsApp chooser
 */
export async function openSMS(phone, message) {
  const clean = String(phone || '').replace(/\D/g, '');
  const encodedBody = encodeURIComponent(message);

  // smsto: strictly targets default SMS/MMS Messenger app on Android, bypassing Truecaller / WhatsApp
  const smsUrl =
    Platform.OS === 'ios'
      ? `sms:${clean}&body=${encodedBody}`
      : `smsto:${clean}?body=${encodedBody}`;

  try {
    await Linking.openURL(smsUrl);
  } catch (err) {
    try {
      // Standard sms: fallback
      await Linking.openURL(`sms:${clean}?body=${encodedBody}`);
    } catch (e2) {
      Alert.alert('Cannot Open Messenger', 'Could not open the default SMS Messenger app on this device.');
    }
  }
}

/**
 * Interactive Reminder Dispatcher:
 * - Option 1: Send via SMS (Directly opens native SMS Messenger)
 * - Option 2: WhatsApp (Direct Chat)
 * - Option 3: Search in WhatsApp
 */
export function sendReminderChoice({ phone, message, partyName = 'Customer' }) {
  const formatted = formatWhatsAppNumber(phone);
  const displayPhone = phone || 'Not set';

  Alert.alert(
    `Reminder for ${partyName}`,
    `Phone: ${displayPhone}\n\nChoose an option:`,
    [
      {
        text: '📱 Send via SMS (Messenger)',
        onPress: () => openSMS(phone, message),
      },
      {
        text: `💬 WhatsApp (${formatted ? `+${formatted}` : 'Direct'})`,
        onPress: () => openWhatsAppDirect(phone, message),
      },
      {
        text: '🔍 Search in WhatsApp',
        onPress: () => openWhatsAppSearch(message),
      },
      {
        text: 'Cancel',
        style: 'cancel',
      },
    ]
  );
}
