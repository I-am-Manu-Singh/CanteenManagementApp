import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

export async function speakHindi(text: string) {
  try {
    await Speech.stop();
    Speech.speak(text, {
      language: 'hi-IN',
      rate: 0.92,
      pitch: 1.0,
    });
  } catch {
    // Gracefully ignore on devices without TTS engine
  }
}

export function stopSpeaking() {
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}

export function triggerHaptic(type: 'light' | 'medium' | 'warning' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (type === 'warning') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else if (type === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (type === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // ignore
  }
}

