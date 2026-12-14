import { Check, CheckCheck, FileText, Reply, Star } from 'lucide-react-native';
import React from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { Attachment, ChatMessage } from '@/types';
import { formatShortTime } from '@/utils/formatters';
import { triggerLightHaptic } from '@/utils/haptics';
import { isAudioAttachment } from '@/utils/voiceAudio';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';

interface ChatMessageBubbleProps {
  item: ChatMessage;
  isMine: boolean;
  onLongPress: (msg: ChatMessage) => void;
  onSwipeReply?: (msg: ChatMessage) => void;
  onPreviewImage: (url: string) => void;
}

/**
 * Renders an individual consultation message bubble or pinned problem brief card,
 * with swipe-right gesture support for instant replies.
 */
export function ChatMessageBubble({
  item,
  isMine,
  onLongPress,
  onSwipeReply,
  onPreviewImage,
}: ChatMessageBubbleProps) {
  const { palette, isDark } = useTheme();
  const translateX = useSharedValue(0);
  const triggeredReply = useSharedValue(false);

  const fireSwipeReply = () => {
    triggerLightHaptic();
    onSwipeReply?.(item);
  };

  const panGesture = Gesture.Pan()
    .enabled(Boolean(onSwipeReply) && !item.isProblemPost)
    .activeOffsetX([14, 999])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      const clamped = Math.max(0, Math.min(64, e.translationX));
      translateX.value = clamped;
      if (clamped >= 44 && !triggeredReply.value) {
        triggeredReply.value = true;
        runOnJS(fireSwipeReply)();
      }
    })
    .onEnd(() => {
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
      triggeredReply.value = false;
    });

  const rowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const replyHintStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, translateX.value / 36),
    transform: [{ scale: Math.min(1, 0.7 + translateX.value / 120) }],
  }));

  const reactionsList = item.reactions
    ? (Object.entries(item.reactions) as [string, string[]][])
    : [];

  if (item.isProblemPost) {
    return (
      <View
        style={[
          styles.problemCard,
          { backgroundColor: palette.card, borderColor: palette.accent },
        ]}
      >
        <Text style={{ color: palette.accent, fontSize: 11, fontWeight: '800' }}>
          {item.problemCategory || 'General Consultation'}
        </Text>
        <Text style={{ color: palette.text, fontSize: 14.5, fontWeight: '800' }}>
          {item.problemTitle || item.text}
        </Text>
        {item.problemDescription ? (
          <Text style={{ color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
            {item.problemDescription}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <GestureDetector gesture={panGesture}>
      <View style={styles.swipeWrap}>
        <Animated.View style={[styles.swipeHint, replyHintStyle]}>
          <View style={[styles.swipeHintCircle, { backgroundColor: palette.accentSoft }]}>
            <Reply size={14} color={palette.accent} />
          </View>
        </Animated.View>

        <Animated.View style={rowAnimStyle}>
          <Pressable
            onLongPress={() => {
              triggerLightHaptic();
              onLongPress(item);
            }}
            style={[styles.msgRow, isMine ? styles.msgRowRight : styles.msgRowLeft]}
          >
      <View
        style={[
          styles.bubble,
          isMine
            ? {
                backgroundColor: isDark ? BRAND_COLORS.brandPrimary : '#020617',
                borderBottomRightRadius: 4,
              }
            : {
                backgroundColor: palette.card,
                borderColor: palette.border,
                borderWidth: 1,
                borderBottomLeftRadius: 4,
              },
        ]}
      >
        {item.forwardedFrom ? (
          <Text
            style={{
              fontSize: 10,
              fontStyle: 'italic',
              color: isMine ? '#cbd5e1' : palette.textMuted,
              marginBottom: 3,
            }}
          >
            Forwarded
          </Text>
        ) : null}

        {item.replyTo ? (
          <View
            style={[
              styles.replyQuote,
              {
                backgroundColor: isMine ? 'rgba(255,255,255,0.12)' : palette.surfaceSecondary,
                borderLeftColor: palette.accent,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 10.5,
                fontWeight: '800',
                color: isMine ? BRAND_COLORS.brandSecondary : palette.accent,
              }}
            >
              {item.replyTo.senderName}
            </Text>
            <Text
              style={{
                fontSize: 11,
                color: isMine ? '#e2e8f0' : palette.textSecondary,
              }}
              numberOfLines={2}
            >
              {item.replyTo.text || 'Attachment'}
            </Text>
          </View>
        ) : null}

        {item.attachments?.map((att: Attachment, idx: number) =>
          isAudioAttachment(att) && att.url ? (
            <VoiceMessagePlayer key={att.id || idx} attachment={att} isMine={isMine} />
          ) : att.type === 'image' && att.url ? (
            <Pressable key={att.id || idx} onPress={() => onPreviewImage(att.url)}>
              <Image source={{ uri: att.url }} style={styles.msgImg} resizeMode="cover" />
            </Pressable>
          ) : (
            <Pressable
              key={att.id || idx}
              onPress={() => att.url && Linking.openURL(att.url).catch(() => {})}
              style={[
                styles.msgDoc,
                {
                  backgroundColor: isMine
                    ? 'rgba(255,255,255,0.14)'
                    : palette.surfaceSecondary,
                },
              ]}
            >
              <FileText size={14} color={isMine ? '#fff' : palette.accent} />
              <Text
                style={{
                  flex: 1,
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: isMine ? '#fff' : palette.text,
                }}
                numberOfLines={1}
              >
                {att.name}
              </Text>
            </Pressable>
          )
        )}

        {item.text ? (
          <Text
            style={{
              fontSize: 14,
              lineHeight: 20,
              color: isMine ? '#ffffff' : palette.text,
            }}
          >
            {item.text}
          </Text>
        ) : null}

        <View style={styles.msgFooter}>
          {item.isStarred ? <Star size={11} color="#facc15" fill="#facc15" /> : null}
          <Text
            style={{
              fontSize: 10,
              color: isMine ? 'rgba(255,255,255,0.72)' : palette.textMuted,
            }}
          >
            {formatShortTime(item.createdAt)}
          </Text>
          {isMine ? (
            item.isOptimistic ? (
              <Check size={12} color="rgba(255,255,255,0.6)" />
            ) : item.isRead ? (
              <CheckCheck size={13} color={BRAND_COLORS.brandSecondary} />
            ) : (
              <CheckCheck size={13} color="rgba(255,255,255,0.7)" />
            )
          ) : null}
        </View>

        {reactionsList.length > 0 ? (
          <View style={styles.reactionsRow}>
            {reactionsList.map(([emoji, users]) => (
              <View
                key={emoji}
                style={[
                  styles.reactionPill,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={{ fontSize: 11 }}>
                  {emoji} {users.length > 1 ? users.length : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
          </Pressable>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  problemCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 5,
    marginBottom: 6,
  },
  swipeWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  swipeHint: {
    position: 'absolute',
    left: 4,
    zIndex: 0,
  },
  swipeHintCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgRow: {
    flexDirection: 'row',
    marginVertical: 2,
  },
  msgRowRight: { justifyContent: 'flex-end' },
  msgRowLeft: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 4,
  },
  replyQuote: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 3,
  },
  msgImg: {
    width: 210,
    height: 160,
    borderRadius: 12,
    marginBottom: 4,
  },
  msgDoc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  msgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  reactionPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
});
