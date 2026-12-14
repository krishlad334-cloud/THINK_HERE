import { ExternalLink, Mic, Pause, Play } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS } from '@/theme/tokens';
import { Attachment } from '@/types';
import { formatAudioSeconds, loadExpoAudio } from '@/utils/voiceAudio';

interface VoiceMessagePlayerProps {
  attachment: Attachment;
  isMine: boolean;
}

/**
 * Inline audio voice-message player bubble with native playback and URL fallback.
 */
export function VoiceMessagePlayer({ attachment, isMine }: VoiceMessagePlayerProps) {
  const { palette } = useTheme();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);

  const playerRef = useRef<any | null>(null);
  const subRef = useRef<any | null>(null);

  useEffect(() => {
    return () => {
      try {
        subRef.current?.remove?.();
      } catch {
        // Ignore listener cleanup
      }
      try {
        playerRef.current?.pause?.();
        playerRef.current?.remove?.();
      } catch {
        // Ignore player cleanup
      }
      subRef.current = null;
      playerRef.current = null;
    };
  }, [attachment.url]);

  const handleTogglePlay = async () => {
    if (!attachment.url) return;
    const mod = loadExpoAudio();
    if (!mod?.createAudioPlayer) {
      Linking.openURL(attachment.url).catch(() => {});
      return;
    }

    try {
      await mod.setAudioModeAsync?.({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (!playerRef.current) {
        const player = mod.createAudioPlayer(attachment.url);
        playerRef.current = player;
        subRef.current = player.addListener('playbackStatusUpdate', (status: any) => {
          setIsPlaying(Boolean(status?.playing));
          setCurrentSec(Number(status?.currentTime || 0));
          if (status?.duration) {
            setDurationSec(Number(status.duration));
          }
          if (status?.didJustFinish) {
            setIsPlaying(false);
            setCurrentSec(0);
            try {
              player.seekTo(0);
            } catch {
              // Ignore seek reset error
            }
          }
        });
        player.play();
        setIsPlaying(true);
        return;
      }

      if (isPlaying) {
        playerRef.current.pause();
        setIsPlaying(false);
      } else {
        if (durationSec > 0 && currentSec >= durationSec - 0.15) {
          await playerRef.current.seekTo(0);
        }
        playerRef.current.play();
        setIsPlaying(true);
      }
    } catch {
      Linking.openURL(attachment.url).catch(() => {});
    }
  };

  const progressPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentSec / durationSec) * 100)) : 0;

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: isMine ? 'rgba(255,255,255,0.14)' : palette.surfaceSecondary,
        },
      ]}
    >
      <Pressable
        onPress={handleTogglePlay}
        style={[
          styles.playBtn,
          {
            backgroundColor: isMine ? BRAND_COLORS.brandPrimary : palette.accent,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause voice message' : 'Play voice message'}
      >
        {isPlaying ? (
          <Pause size={15} color={BRAND_COLORS.brandSecondary} />
        ) : (
          <Play size={15} color={BRAND_COLORS.brandSecondary} />
        )}
      </Pressable>

      <View style={styles.mid}>
        <View style={styles.labelRow}>
          <Mic size={12} color={isMine ? BRAND_COLORS.brandPrimary : palette.accent} />
          <Text
            style={{
              flex: 1,
              fontSize: 11.5,
              fontWeight: '700',
              color: isMine ? '#ffffff' : palette.text,
            }}
            numberOfLines={1}
          >
            {attachment.name || 'Voice message'}
          </Text>
        </View>

        <View
          style={[
            styles.track,
            {
              backgroundColor: isMine ? 'rgba(255,255,255,0.22)' : palette.border,
            },
          ]}
        >
          <View
            style={[
              styles.fill,
              {
                width: `${progressPct}%`,
                backgroundColor: isMine ? BRAND_COLORS.brandPrimary : palette.accent,
              },
            ]}
          />
        </View>

        <View style={styles.metaRow}>
          <Text
            style={{
              fontSize: 10,
              fontWeight: '600',
              color: isMine ? 'rgba(255,255,255,0.75)' : palette.textMuted,
            }}
          >
            {durationSec > 0
              ? `${formatAudioSeconds(currentSec)} / ${formatAudioSeconds(durationSec)}`
              : attachment.size || 'Tap to play'}
          </Text>
          {attachment.url ? (
            <Pressable
              onPress={() => Linking.openURL(attachment.url).catch(() => {})}
              hitSlop={6}
            >
              <ExternalLink size={11} color={isMine ? 'rgba(255,255,255,0.75)' : palette.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    minWidth: 210,
    marginBottom: 2,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: {
    flex: 1,
    gap: 5,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
