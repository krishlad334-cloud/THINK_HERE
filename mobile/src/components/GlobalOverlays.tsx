import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { formatCallTimer } from '@/utils/formatters';
import { AppButton } from './AppButton';
import { UserAvatar } from './UserAvatar';

export function GlobalOverlays() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { toast, wakeupMessage, privacyAlert, closeToast, setPrivacyAlert } = useToast();
  const {
    incomingCall,
    activeCall,
    callSeconds,
    isMuted,
    isSpeakerOn,
    toggleMute,
    toggleSpeaker,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
  } = useSocket();

  const getToastColors = () => {
    switch (toast?.type) {
      case 'success':
        return { bg: '#064e3b', border: '#10b981', icon: <CheckCircle2 size={18} color="#34d399" /> };
      case 'error':
        return { bg: '#881337', border: '#fb7185', icon: <AlertTriangle size={18} color="#fda4af" /> };
      case 'warning':
        return { bg: '#78350f', border: '#f59e0b', icon: <AlertTriangle size={18} color="#fcd34d" /> };
      default:
        return { bg: '#0f172a', border: '#0891b2', icon: <Info size={18} color="#5EEAD4" /> };
    }
  };

  const toastStyle = getToastColors();

  return (
    <>
      {wakeupMessage ? (
        <View style={[styles.wakeupBanner, { top: insets.top + 8 }]}>
          <Text style={styles.wakeupText}>{wakeupMessage}</Text>
        </View>
      ) : null}

      {toast ? (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          style={[
            styles.toastCard,
            {
              top: insets.top + (wakeupMessage ? 52 : 10),
              backgroundColor: toastStyle.bg,
              borderColor: toastStyle.border,
            },
          ]}
        >
          {toastStyle.icon}
          <View style={styles.toastContent}>
            <Text style={styles.toastTitle}>{toast.title}</Text>
            <Text style={styles.toastMsg} numberOfLines={3}>
              {toast.message}
            </Text>
          </View>
          <Pressable onPress={closeToast} hitSlop={8}>
            <X size={16} color="#cbd5e1" />
          </Pressable>
        </Animated.View>
      ) : null}

      {/* Contact Privacy Guard Modal */}
      <Modal
        visible={Boolean(privacyAlert)}
        transparent
        animationType="fade"
        onRequestClose={() => setPrivacyAlert(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.privacyHeader}>
              <View style={[styles.privacyIcon, { backgroundColor: palette.warningSoft }]}>
                <ShieldAlert size={24} color={palette.warning} />
              </View>
              <Text style={[styles.modalTitle, { color: palette.text }]}>
                OverThink Safety Guard
              </Text>
            </View>
            <Text style={[styles.modalDesc, { color: palette.textSecondary }]}>
              {privacyAlert?.message}
            </Text>
            {privacyAlert?.violations?.length ? (
              <View style={styles.violationTags}>
                {privacyAlert.violations.map((v) => (
                  <View key={v} style={[styles.violationTag, { backgroundColor: palette.dangerSoft }]}>
                    <Text style={{ color: palette.danger, fontSize: 11, fontWeight: '700' }}>{v}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <AppButton
              title="I Understand"
              onPress={() => setPrivacyAlert(null)}
              fullWidth
              style={{ marginTop: 14 }}
            />
          </View>
        </View>
      </Modal>

      {/* Incoming Call Modal */}
      <Modal visible={Boolean(incomingCall)} transparent animationType="slide">
        <View style={styles.callBackdrop}>
          <View style={styles.callCard}>
            <Text style={styles.callBadge}>
              Incoming {incomingCall?.callType === 'audio' ? 'Audio' : 'Video'} Consultation Call
            </Text>
            <UserAvatar
              src={incomingCall?.participantAvatar}
              name={incomingCall?.participantName}
              role={incomingCall?.participantRole}
              size="2xl"
            />
            <Text style={styles.callName}>{incomingCall?.participantName}</Text>
            <Text style={styles.callSub}>OverThink Encrypted Consultation Room</Text>

            <View style={styles.callActionsRow}>
              <Pressable
                onPress={() => rejectIncomingCall('declined')}
                style={[styles.roundCallBtn, { backgroundColor: '#e11d48' }]}
              >
                <PhoneOff size={24} color="#ffffff" />
                <Text style={styles.roundCallLabel}>Decline</Text>
              </Pressable>

              <Pressable
                onPress={() => acceptIncomingCall()}
                style={[styles.roundCallBtn, { backgroundColor: '#10b981' }]}
              >
                <Phone size={24} color="#ffffff" />
                <Text style={styles.roundCallLabel}>Accept</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Active Call Signaling Modal */}
      <Modal visible={Boolean(activeCall)} transparent animationType="fade">
        <View style={styles.callBackdrop}>
          <View style={styles.callCard}>
            <Text style={styles.callBadge}>
              {activeCall?.callType === 'audio' ? 'Audio Call' : 'Video Consultation Call'}
            </Text>
            <UserAvatar
              src={activeCall?.participantAvatar}
              name={activeCall?.participantName}
              role={activeCall?.participantRole}
              size="2xl"
            />
            <Text style={styles.callName}>{activeCall?.participantName}</Text>
            <Text style={styles.callTimer}>
              {activeCall?.status === 'connected'
                ? formatCallTimer(callSeconds)
                : activeCall?.statusText || 'Connecting...'}
            </Text>
            <Text style={styles.callNote}>
              Live Socket.IO call signaling active. Note: Full WebRTC media streaming requires an EAS Development/Production build with native WebRTC linked.
            </Text>

            <View style={styles.callControls}>
              <Pressable
                onPress={toggleMute}
                style={[
                  styles.controlBtn,
                  { backgroundColor: isMuted ? '#ef4444' : 'rgba(255,255,255,0.14)' },
                ]}
              >
                {isMuted ? <MicOff size={20} color="#fff" /> : <Mic size={20} color="#fff" />}
              </Pressable>

              <Pressable
                onPress={() => endCall('hangup')}
                style={[styles.controlBtn, { backgroundColor: '#e11d48', width: 64, height: 64 }]}
              >
                <PhoneOff size={24} color="#fff" />
              </Pressable>

              <Pressable
                onPress={toggleSpeaker}
                style={[
                  styles.controlBtn,
                  { backgroundColor: isSpeakerOn ? BRAND_COLORS.brandCyan : 'rgba(255,255,255,0.14)' },
                ]}
              >
                {isSpeakerOn ? <Volume2 size={20} color="#fff" /> : <VolumeX size={20} color="#fff" />}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wakeupBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9998,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderColor: 'rgba(250, 204, 21, 0.5)',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
  },
  wakeupText: {
    color: '#fde68a',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  toastCard: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  toastContent: {
    flex: 1,
    gap: 2,
  },
  toastTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  toastMsg: {
    color: '#e2e8f0',
    fontSize: 12,
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADII.xxl,
    borderWidth: 1,
    padding: 22,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  privacyIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  violationTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  violationTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  callBackdrop: {
    flex: 1,
    backgroundColor: '#0A0816',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  callCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 14,
  },
  callBadge: {
    color: BRAND_COLORS.brandSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  callName: {
    color: '#F5F3FF',
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  callSub: {
    color: '#A9A4C8',
    fontSize: 13,
  },
  callTimer: {
    color: BRAND_COLORS.brandSecondary,
    fontSize: 18,
    fontWeight: '800',
  },
  callNote: {
    color: '#94a3b8',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },
  callActionsRow: {
    flexDirection: 'row',
    gap: 44,
    marginTop: 28,
  },
  roundCallBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  roundCallLabel: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  callControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 26,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
