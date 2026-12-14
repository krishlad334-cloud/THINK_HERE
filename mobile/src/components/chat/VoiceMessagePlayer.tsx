import { Pause, Play } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS } from '@/theme/tokens';
import { Attachment } from '@/types';
import { formatAudioSeconds, loadExpoAudio } from '@/utils/voiceAudio';

const WAVE_BAR_HEIGHTS = [7, 13, 18, 10, 20, 14, 9, 17, 21, 12, 16, 10, 18, 13, 8, 15, 11, 14];

interface VoiceMessagePlayerProps {
  attachment: Attachment;
  isMine: boolean;
}

/**
 * WhatsApp-style inline voice-note player bubble with waveform progress and fallback.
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

  const progressRatio =
    durationSec > 0 ? Math.min(1, Math.max(0, currentSec / durationSec)) : 0;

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
            backgroundColor: isMine ? '#00a884' : palette.accent,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause voice message' : 'Play voice message'}
      >
        {isPlaying ? (
          <Pause size={15} color="#ffffff" />
        ) : (
          <Play size={15} color="#ffffff" />
        )}
      </Pressable>

      <View style={styles.mid}>
        <View style={styles.barsRow}>
          {WAVE_BAR_HEIGHTS.map((h, idx) => {
            const active = idx / WAVE_BAR_HEIGHTS.length <= progressRatio;
            return (
              <View
                key={idx}
                style={[
                  styles.bar,
                  {
                    height: h,
                    backgroundColor: active
                      ? isMine
                        ? BRAND_COLORS.brandSecondary
                        : '#00a884'
                      : isMine
                        ? 'rgba(255,255,255,0.35)'
                        : palette.border,
                  },
                ]}
              />
            );
          })}
        </View>

        <View style={styles.metaRow}>
          <Text
            style={{
              fontSize: 10.5,
              fontWeight: '700',
              color: isMine ? 'rgba(255,255,255,0.8)' : palette.textMuted,
              fontVariant: ['tabular-nums'],
            }}
          >
            {durationSec > 0
              ? formatAudioSeconds(isPlaying || currentSec > 0 ? currentSec : durationSec)
              : 'Voice note'}
          </Text>
          {attachment.size ? (
            <Text
              style={{
                fontSize: 10,
                color: isMine ? 'rgba(255,255,255,0.65)' : palette.textMuted,
              }}
            >
              {attachment.size}
            </Text>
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
    borderRadius: 14,
    minWidth: 215,
    marginBottom: 2,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: {
    flex: 1,
    gap: 5,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 22,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
