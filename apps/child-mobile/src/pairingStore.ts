/**
 * Persist the child's pairing across launches. Validated on read so a corrupt
 * or tampered store never yields a trusted pairing.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PairingPayloadSchema, type PairingPayload } from '@the-parent-app/core/pairing';

const KEY = 'tpa.pairing';

export async function getStoredPairing(): Promise<PairingPayload | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = PairingPayloadSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function savePairing(pairing: PairingPayload): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(pairing));
}

export async function clearPairing(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
