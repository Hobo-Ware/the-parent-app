/**
 * Pair screen: the child scans the QR from the parent app (or pastes the code)
 * to receive the pairing payload. Read-only pairing - no account, no login for
 * the child.
 *
 * `onDemo` is a development affordance only. Omitting it removes the entry point
 * entirely, which is what a release build does: a demo feed is content no parent
 * approved, and product-principles.md §1 forbids any path that makes unapproved
 * content reachable - including "just for a preview".
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { decodePairingPayload, type PairingPayload } from '@the-parent-app/core/pairing';
import { C } from './theme';

export function PairScreen({
  onPaired,
  onDemo,
}: {
  onPaired: (pairing: PairingPayload) => void;
  onDemo?: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [scanned, setScanned] = useState(false);

  function submit(encoded: string) {
    const pairing = decodePairingPayload(encoded.trim());
    if (!pairing) {
      setError('That is not a valid pairing code.');
      setScanned(false);
      return;
    }
    onPaired(pairing);
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Pair this device</Text>
      <Text style={styles.sub}>Scan the code shown in the parent app, or paste it below.</Text>

      <View style={styles.camera}>
        {permission?.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={
              scanned
                ? undefined
                : ({ data }) => {
                    setScanned(true);
                    submit(data);
                  }
            }
          />
        ) : (
          <Pressable style={styles.enable} onPress={requestPermission}>
            <Text style={styles.enableText}>Enable camera to scan</Text>
          </Pressable>
        )}
      </View>

      <TextInput
        style={styles.input}
        placeholder="Paste pairing code"
        placeholderTextColor={C.muted}
        value={code}
        onChangeText={setCode}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable style={styles.button} onPress={() => submit(code)}>
        <Text style={styles.buttonText}>Pair with code</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {onDemo ? (
        <Pressable style={styles.demo} onPress={onDemo}>
          <Text style={styles.demoText}>Preview demo feed</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, paddingTop: 72, paddingHorizontal: 20 },
  title: { color: C.text, fontSize: 24, fontWeight: '700', marginBottom: 6 },
  sub: { color: C.muted, fontSize: 15, marginBottom: 20 },
  camera: {
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: C.surface,
    marginBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enable: { padding: 16 },
  enableText: { color: C.text, fontSize: 16, fontWeight: '600' },
  input: {
    color: C.text,
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 12,
  },
  button: { backgroundColor: C.brand, borderRadius: 12, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { color: C.danger, marginTop: 12 },
  demo: { marginTop: 24, alignItems: 'center' },
  demoText: { color: C.muted, fontSize: 15 },
});
