/**
 * Child app (React Native / Expo) - the locked-down consumer player.
 *
 * Deliberately minimal and locked per product-principles.md and ui.md: a grid
 * of only approved videos and a player. No search, no related rail, no shorts,
 * no autoplay into anything unapproved - when a video ends, we return to the
 * grid. The whitelist comes from the shared core (here seeded for the demo; in
 * production from createChildSession's verified pull).
 */
import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import YoutubePlayer from 'react-native-youtube-iframe';
import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';
import { listEntries } from '@the-parent-app/core/whitelist';
import { demoWhitelist } from './src/demoWhitelist';

const COLORS = {
  bg: '#16181a',
  surface: '#1e2123',
  ink: '#fafaf8',
  soft: '#a8a399',
  accent: '#7fb6a2',
};

function thumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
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
          height={240}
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
      <Text style={styles.heading}>Your videos</Text>
      <FlatList
        data={videos}
        keyExtractor={(item) => entryId(item)}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.grid}
        renderItem={({ item }) =>
          item.kind === 'youtube' ? (
            <Pressable style={styles.card} onPress={() => setPlaying(item)}>
              <Image style={styles.thumb} source={{ uri: thumbnailUrl(item.refId) }} />
              <Text style={styles.title} numberOfLines={2}>
                {item.title}
              </Text>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 64, paddingHorizontal: 16 },
  heading: { color: COLORS.ink, fontSize: 24, fontWeight: '700', marginBottom: 16 },
  grid: { paddingBottom: 40 },
  row: { gap: 14 },
  card: { flex: 1, marginBottom: 16 },
  thumb: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: COLORS.surface },
  title: { color: COLORS.ink, fontSize: 14, fontWeight: '600', marginTop: 8 },
  back: { paddingVertical: 12 },
  backText: { color: COLORS.accent, fontSize: 17, fontWeight: '600' },
  nowPlaying: { color: COLORS.soft, fontSize: 16, marginTop: 16 },
});
