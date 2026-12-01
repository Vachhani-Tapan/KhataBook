import { Linking, Alert, Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as SMS from 'expo-sms';
import * as Sharing from 'expo-sharing';

async function downloadQrToCache(qrUrl) {
  const destFile = new File(Paths.cache, `payment_qr_${Date.now()}.png`);
  const downloaded = await File.downloadFileAsync(qrUrl, destFile, { idempotent: true });
  return {
    uri: downloaded.uri,
    contentUri: downloaded.contentUri || downloaded.uri,
  };
}

export const DEFAULT_SMS_TEMPLATE =
  'Hi, Entry added for Rs -{amount} on {date}.\nTotal dues : Rs +{balance}.\nThank you\n{businessName}';

export function buildSmsMessage({
  template,
  amount = 0,
  balance = 0,
  date = '',
  businessName = 'My Business',
  partyName = 'Customer',
}) {
  const tpl = template && template.trim() ? template : DEFAULT_SMS_TEMPLATE;
  return tpl
    .replace(/\{amount\}/g, String(amount))
    .replace(/\{balance\}/g, String(balance))
    .replace(/\{date\}/g, String(date))
    .replace(/\{businessName\}/g, String(businessName))
    .replace(/\{partyName\}/g, String(partyName));
}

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
 * Opens Native SMS / MMS composer with the message AND optional QR Code image attachment via expo-sms
 */
export async function openSMS(phone, message, qrUrl = '') {
  const clean = String(phone || '').replace(/\D/g, '');

  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable) {
      let attachmentUri = null;
      if (qrUrl) {
        try {
          const destFile = new File(Paths.cache, `payment_qr_${Date.now()}.png`);
          const downloaded = await File.downloadFileAsync(qrUrl, destFile, { idempotent: true });
          attachmentUri = Platform.OS === 'android'
            ? (downloaded.contentUri || downloaded.uri)
            : downloaded.uri;
        } catch (dlErr) {
          console.log('QR download failed:', dlErr?.message);
        }
      }

      await SMS.sendSMSAsync(
        clean ? [clean] : [],
        message,
        attachmentUri
          ? {
              attachments: {
                uri: attachmentUri,
                mimeType: 'image/png',
                filename: 'payment_qr.png',
              },
            }
          : undefined
      );
      return;
    }
  } catch (err) {
    // Fall back to smsto: URL scheme below
  }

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
      await Linking.openURL(`sms:${clean}?body=${encodedBody}`);
    } catch (e2) {
      Alert.alert('Cannot Open Messenger', 'Could not open the default SMS Messenger app on this device.');
    }
  }
}

/**
 * Downloads the QR code image and opens the native share sheet with the actual PNG image file
 */
export async function shareQrImage(qrUrl, message = '') {
  if (!qrUrl) {
    return Alert.alert('No QR Code', 'Please upload your Payment QR Code in More > Payment Settings first.');
  }

  try {
    const { uri } = await downloadQrToCache(qrUrl);

    if (Platform.OS === 'android' && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Share Payment QR Code',
        UTI: 'public.png',
      });
      return;
    }

    await Share.share({
      title: 'Payment QR Code',
      message,
      url: uri,
    });
  } catch (err) {
    Alert.alert('Share Failed', err?.message || 'Could not download or share QR Code image.');
  }
}

/**
 * Interactive Reminder Dispatcher:
 * - Option 1: Send via SMS (Directly opens native SMS Messenger)
 * - Option 2: WhatsApp (Direct Chat)
 * - Option 3: Share QR Code Image (if QR is uploaded)
 */
export function sendReminderChoice({ phone, message, partyName = 'Customer', qrUrl = '' }) {
  const formatted = formatWhatsAppNumber(phone);
  const displayPhone = phone || 'Not set';

  const buttons = [
    {
      text: '📱 Send via SMS (Messenger)',
      onPress: () => openSMS(phone, message, qrUrl),
    },
    {
      text: `💬 WhatsApp (${formatted ? `+${formatted}` : 'Direct'})`,
      onPress: () => openWhatsAppDirect(phone, message),
    },
  ];

  if (qrUrl) {
    buttons.push({
      text: '🖼️ Share QR Code Image',
      onPress: () => shareQrImage(qrUrl, message),
    });
  } else {
    buttons.push({
      text: '🔍 Search in WhatsApp',
      onPress: () => openWhatsAppSearch(message),
    });
  }

  buttons.push({
    text: 'Cancel',
    style: 'cancel',
  });

  Alert.alert(
    `Reminder for ${partyName}`,
    `Phone: ${displayPhone}\n\nChoose an option:`,
    buttons
  );
}
