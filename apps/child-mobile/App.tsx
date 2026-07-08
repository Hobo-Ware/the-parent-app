/**
 * Child app (React Native / Expo) - the locked-down consumer player, styled
 * like YouTube mobile: a dark single-column feed of big thumbnails, tap to
 * play. Deliberately no search, no chips, no related rail, no shorts, no
 * autoplay into anything unapproved (per product-principles.md / ui.md). The
 * whitelist comes from the shared core (seeded here for the demo; in production
 * from createChildSession's verified pull).
 */
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import YoutubePlayer from 'react-native-youtube-iframe';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { listEntries } from '@the-parent-app/core/whitelist';
import { demoWhitelist } from './src/demoWhitelist';

// YouTube-mobile dark palette. RN can't use the CSS token system, so the
// child keeps its own small palette tuned to feel native + calm.
const C = {
  bg: '#0f0f0f',
  text: '#f1f1f1',
  muted: '#aaaaaa',
  surface: '#212121',
  brand: '#ff0033',
};

function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function Header() {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>▶</Text>
        </View>
        <Text style={styles.brandText}>The Parent App</Text>
      </View>
      <Text style={styles.lock} accessibilityLabel="Locked to approved videos">
        🔒
      </Text>
    </View>
  );
}

export default function App() {
  const videos = useMemo(
    () => listEntries(demoWhitelist()).filter((entry) => entry.kind === 'youtube'),
    [],
  );
  const [playing, setPlaying] = useState<WhitelistEntry | null>(null);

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
        ListHeaderComponent={Header}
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
  lock: { fontSize: 16 },
  feed: { paddingBottom: 40 },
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
