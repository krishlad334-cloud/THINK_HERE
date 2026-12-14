import {
  Image as ImageIcon,
  Mic,
  Paperclip,
  Send,
  Trash2,
} from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { BRAND_COLORS } from '@/theme/tokens';
import { formatAudioSeconds } from '@/utils/voiceAudio';

const WHATSAPP_WAVE_HEIGHTS = [7, 15, 10, 20, 12, 22, 9, 17, 13, 19, 11, 14];

interface WhatsAppChatComposerProps {
  bottomInset: number;
  inputText: string;
  onChangeText: (text: string) => void;
  hasAttachments: boolean;
  isUploading: boolean;
  isRecordingVoice: boolean;
  voiceSeconds: number;
  isSendingVoice: boolean;
  onPickImage: () => void;
  onPickDocument: () => void;
  onStartVoice: () => void;
  onCancelVoice: () => void;
  onSendVoice: () => void;
  onSendText: () => void;
}

/**
 * Authentic WhatsApp-style consultation chat composer:
 * pill input + circular Mic/Send FAB, plus Trash/Waveform/Timer/Send bar while recording.
 */
export function WhatsAppChatComposer({
  bottomInset,
  inputText,
  onChangeText,
  hasAttachments,
  isUploading,
  isRecordingVoice,
  voiceSeconds,
  isSendingVoice,
  onPickImage,
  onPickDocument,
  onStartVoice,
  onCancelVoice,
  onSendVoice,
  onSendText,
}: WhatsAppChatComposerProps) {
  const { palette } = useTheme();
  const canSendText = Boolean(inputText.trim() || hasAttachments) && !isUploading;

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingBottom: Math.max(10, bottomInset),
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
        },
      ]}
    >
      {isRecordingVoice || isSendingVoice ? (
        <View style={styles.recordingRow}>
          <Pressable
            onPress={onCancelVoice}
            disabled={isSendingVoice}
            style={[
              styles.trashCircle,
              { backgroundColor: palette.surfaceSecondary, opacity: isSendingVoice ? 0.5 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Discard voice message"
          >
            <Trash2 size={18} color={palette.danger} />
          </Pressable>

          <View
            style={[
              styles.wavePill,
              { backgroundColor: palette.inputBg, borderColor: palette.border },
            ]}
          >
            <View style={styles.liveDot} />
            <Text style={[styles.timerText, { color: palette.text }]}>
              {formatAudioSeconds(voiceSeconds)}
            </Text>
            <View style={styles.barsRow}>
              {WHATSAPP_WAVE_HEIGHTS.map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveBar,
                    {
                      height: h,
                      backgroundColor: isSendingVoice ? palette.textMuted : '#00a884',
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={{ fontSize: 11, fontWeight: '600', color: palette.textMuted }}>
              {isSendingVoice ? 'Sending...' : 'Recording'}
            </Text>
          </View>

          <Pressable
            onPress={onSendVoice}
            disabled={isSendingVoice}
            style={[
              styles.fabCircle,
              { backgroundColor: '#00a884', opacity: isSendingVoice ? 0.65 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Send voice message"
          >
            {isSendingVoice ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Send size={19} color="#ffffff" />
            )}
          </Pressable>
        </View>
      ) : (
        <View style={styles.idleRow}>
          <View
            style={[
              styles.inputPill,
              { backgroundColor: palette.inputBg, borderColor: palette.border },
            ]}
          >
            <Pressable
              onPress={onPickImage}
              disabled={isUploading}
              style={styles.pillIconBtn}
              hitSlop={6}
            >
              <ImageIcon size={20} color={palette.accent} />
            </Pressable>

            <TextInput
              value={inputText}
              onChangeText={onChangeText}
              placeholder={isUploading ? 'Uploading attachment...' : 'Message...'}
              placeholderTextColor={palette.textMuted}
              multiline
              style={[styles.textInput, { color: palette.text }]}
            />

            <Pressable
              onPress={onPickDocument}
              disabled={isUploading}
              style={styles.pillIconBtn}
              hitSlop={6}
            >
              <Paperclip size={19} color={palette.textSecondary} />
            </Pressable>
          </View>

          {inputText.trim() || hasAttachments ? (
            <Pressable
              onPress={onSendText}
              disabled={!canSendText}
              style={[
                styles.fabCircle,
                { backgroundColor: canSendText ? palette.primary : palette.surfaceSecondary },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
              <Send
                size={18}
                color={canSendText ? BRAND_COLORS.brandSecondary : palette.textMuted}
              />
            </Pressable>
          ) : (
            <Pressable
              onPress={onStartVoice}
              disabled={isUploading}
              style={[
                styles.fabCircle,
                { backgroundColor: '#00a884', opacity: isUploading ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Record Voice Message"
            >
              <Mic size={20} color="#ffffff" />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  idleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    minHeight: 44,
    gap: 4,
  },
  pillIconBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    maxHeight: 110,
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  fabCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
  },
  trashCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wavePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#ef4444',
  },
  timerText: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  barsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    overflow: 'hidden',
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
});
