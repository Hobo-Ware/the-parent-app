/**
 * Child app (React Native / Expo) - the locked-down consumer player.
 *
 * Flow: on launch, load a stored pairing; if present, pull + verify the
 * whitelist via createChildSession and show the approved feed; otherwise show
 * the Pair screen (scan the parent's QR, or preview a demo feed). The feed is
 * YouTube-mobile styled and locked: no search, no chips, no related rail, no
 * autoplay into anything unapproved (product-principles.md / ui.md).
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import YoutubePlayer from 'react-native-youtube-iframe';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { type PairingPayload } from '@the-parent-app/core/pairing';
import { listEntries } from '@the-parent-app/core/whitelist';
import { createSyncClient } from '@the-parent-app/api-client';
import { createChildSession } from '@the-parent-app/child/session';
import { C } from './src/theme';
import { PairScreen } from './src/PairScreen';
import { clearPairing, getStoredPairing, savePairing } from './src/pairingStore';
import { demoWhitelist } from './src/demoWhitelist';

type Status = 'loading' | 'pairing' | 'feed';

function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export default function App() {
  const [status, setStatus] = useState<Status>('loading');
  const [videos, setVideos] = useState<readonly WhitelistEntry[]>([]);
  const [playing, setPlaying] = useState<WhitelistEntry | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activePairing, setActivePairing] = useState<PairingPayload | null>(null);

  useEffect(() => {
    void (async () => {
      const pairing = await getStoredPairing();
      if (pairing) await connect(pairing);
      else setStatus('pairing');
    })();
  }, []);

  async function connect(pairing: PairingPayload) {
    setStatus('loading');
    setActivePairing(pairing);
    try {
      const client = createSyncClient({ baseUrl: pairing.syncEndpoint });
      const session = await createChildSession({ client, pairing });
      const whitelist = await session.sync();
      setVideos(whitelist ? session.approvedVideos(whitelist) : []);
      setSyncError(null);
    } catch (e) {
      setVideos([]);
      setSyncError(e instanceof Error ? e.message : String(e));
    }
    setDemoMode(false);
    setStatus('feed');
  }

  async function onPaired(pairing: PairingPayload) {
    await savePairing(pairing);
    await connect(pairing);
  }

  function onDemo() {
    setVideos(listEntries(demoWhitelist()).filter((e) => e.kind === 'youtube'));
    setDemoMode(true);
    setSyncError(null);
    setStatus('feed');
  }

  async function unpair() {
    await clearPairing();
    setVideos([]);
    setPlaying(null);
    setDemoMode(false);
    setSyncError(null);
    setStatus('pairing');
  }

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <StatusBar style="light" />
        <ActivityIndicator color={C.muted} />
      </View>
    );
  }

  if (status === 'pairing') {
    // The demo feed is unapproved content, so it exists in development only.
    return <PairScreen onPaired={onPaired} onDemo={__DEV__ ? onDemo : undefined} />;
  }

  if (playing && playing.kind === 'youtube') {
    return (
      <View style={styles.screen}>
        <StatusBar style="light" />
        <Pressable style={styles.back} onPress={() => setPlaying(null)}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <YoutubePlayer
          height={230}
          play
          videoId={playing.refId}
          initialPlayerParams={{ modestbranding: true, rel: false, controls: true }}
          onChangeState={(state: string) => {
            if (state === 'ended') setPlaying(null);
          }}
        />
        <Text style={styles.nowPlaying}>{playing.title}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <FlatList
        data={videos}
        keyExtractor={(item) => entryId(item)}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>▶</Text>
              </View>
              <Text style={styles.brandText}>The Parent App</Text>
            </View>
            {demoMode ? (
              <Pressable onPress={() => setStatus('pairing')}>
                <Text style={styles.headerAction}>Demo · Pair</Text>
              </Pressable>
            ) : (
              <Pressable onPress={unpair}>
                <Text style={styles.headerAction}>🔒 Unpair</Text>
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing to watch yet</Text>
            <Text style={styles.emptyText}>
              {syncError
                ? "Can't reach the family library right now."
                : 'Ask a parent to add some videos.'}
            </Text>
            {activePairing ? (
              <>
                <Text style={styles.emptyEndpoint}>{activePairing.syncEndpoint}</Text>
                <Pressable style={styles.retry} onPress={() => connect(activePairing)}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        }
        contentContainerStyle={styles.feed}
        renderItem={({ item }) =>
          item.kind === 'youtube' ? (
            <Pressable style={styles.card} onPress={() => setPlaying(item)}>
              <View style={styles.thumbWrap}>
                <Image style={styles.thumb} source={{ uri: thumbnailUrl(item.refId) }} />
              </View>
              <View style={styles.meta}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarGlyph}>▶</Text>
                </View>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
              </View>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 56,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { backgroundColor: C.brand, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  brandMarkText: { color: '#fff', fontSize: 12 },
  brandText: { color: C.text, fontSize: 18, fontWeight: '700' },
  headerAction: { color: C.muted, fontSize: 14, fontWeight: '600' },
  feed: { paddingBottom: 40, flexGrow: 1 },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 24 },
  emptyTitle: { color: C.text, fontSize: 18, fontWeight: '600', marginBottom: 6 },
  emptyText: { color: C.muted, fontSize: 15, textAlign: 'center' },
  emptyEndpoint: { color: C.muted, fontSize: 12, marginTop: 12, opacity: 0.7 },
  retry: {
    marginTop: 16,
    backgroundColor: C.surface,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryText: { color: C.text, fontSize: 14, fontWeight: '600' },
  card: { marginBottom: 22 },
  thumbWrap: { paddingHorizontal: 12 },
  thumb: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: C.surface },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGlyph: { color: C.muted, fontSize: 13 },
  title: { flex: 1, color: C.text, fontSize: 16, fontWeight: '500', lineHeight: 21 },
  back: { paddingTop: 56, paddingHorizontal: 16, paddingBottom: 8 },
  backText: { color: C.text, fontSize: 17, fontWeight: '600' },
  nowPlaying: { color: C.text, fontSize: 18, fontWeight: '600', paddingHorizontal: 16, marginTop: 16 },
});
