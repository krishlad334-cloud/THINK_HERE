import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  ShieldAlert,
  ShieldCheck,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import { BRAND_COLORS, RADII } from '@/theme/tokens';
import { formatCallTimer } from '@/utils/formatters';
import { getWebRtcModule } from '@/utils/webrtcCall';
import { AppButton } from './AppButton';
import { UserAvatar } from './UserAvatar';

export function GlobalOverlays() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { user } = useAuth();
  const { toast, privacyAlert, closeToast, setPrivacyAlert } = useToast();
  const {
    incomingCall,
    activeCall,
    localStream,
    remoteStream,
    callSeconds,
    isMuted,
    isVideoOff,
    facingMode,
    isMinimized,
    setIsMinimized,
    isSpeakerOn,
    connectionStatus,
    peerMediaState,
    upgradeState,
    e2eeState,
    webrtcSupported,
    toggleMute,
    toggleCamera,
    switchCamera,
    toggleSpeaker,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
    requestUpgradeToVideo,
    respondToVideoUpgrade,
  } = useSocket();
  const [showE2eeCard, setShowE2eeCard] = useState(false);

  const RTCView = useMemo(() => getWebRtcModule()?.RTCView || null, []);

  const isVideoCall = activeCall?.callType === 'video';
  const isConnected = activeCall?.status === 'connected';
  const isReconnecting =
    connectionStatus === 'reconnecting' || activeCall?.status === 'reconnecting';
  const isTerminal = activeCall ? ['busy', 'rejected', 'missed'].includes(activeCall.status) : false;

  const remoteStreamUrl =
    remoteStream && typeof remoteStream.toURL === 'function' ? remoteStream.toURL() : null;
  const localStreamUrl =
    localStream && typeof localStream.toURL === 'function' ? localStream.toURL() : null;

  const hasRemoteVideoTrack = Boolean(
    remoteStream?.getVideoTracks?.()?.some((t: any) => t?.readyState !== 'ended')
  );
  const hasLocalVideoTrack = Boolean(
    localStream?.getVideoTracks?.()?.some((t: any) => t?.readyState !== 'ended')
  );
  const showRemoteVideo = Boolean(
    RTCView &&
      isVideoCall &&
      isConnected &&
      remoteStreamUrl &&
      hasRemoteVideoTrack &&
      peerMediaState.videoEnabled !== false
  );
  const showLocalFullscreen = Boolean(
    RTCView &&
      isVideoCall &&
      !showRemoteVideo &&
      !isTerminal &&
      !isVideoOff &&
      localStreamUrl &&
      hasLocalVideoTrack &&
      !(isConnected && peerMediaState.videoEnabled === false)
  );

  const statusLabel = isTerminal
    ? activeCall?.statusText || 'Call ended'
    : isReconnecting
      ? 'Reconnecting...'
      : isConnected
        ? formatCallTimer(callSeconds)
        : activeCall?.statusText || 'Connecting...';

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
      {toast ? (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          style={[
            styles.toastCard,
            {
              top: insets.top + 10,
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
        <View style={[styles.callBackdrop, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.incomingCard}>
            <View style={styles.e2eeHeaderPill}>
              <ShieldCheck size={14} color="#34d399" />
              <Text style={styles.e2eeHeaderPillText}>End-to-End Encrypted WebRTC</Text>
            </View>

            <Text style={styles.callBadge}>
              Incoming {incomingCall?.callType === 'audio' ? 'Audio' : 'Video'} Consultation
            </Text>

            <View style={styles.incomingAvatarRing}>
              <UserAvatar
                src={incomingCall?.participantAvatar}
                name={incomingCall?.participantName}
                role={incomingCall?.participantRole}
                size="2xl"
              />
            </View>

            <Text style={styles.callName}>{incomingCall?.participantName}</Text>
            <Text style={styles.callSub}>
              {incomingCall?.participantRole === 'consultant'
                ? 'Verified OverThink Consultant'
                : 'OverThink Consultation Room'}
            </Text>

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
                {incomingCall?.callType === 'video' ? (
                  <Video size={24} color="#ffffff" />
                ) : (
                  <Phone size={24} color="#ffffff" />
                )}
                <Text style={styles.roundCallLabel}>Accept</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Minimized Floating Call Bar */}
      {activeCall && isMinimized ? (
        <View
          style={[
            styles.miniCallBar,
            { bottom: Math.max(insets.bottom, 12) + 66 },
          ]}
        >
          <Pressable style={styles.miniCallInfo} onPress={() => setIsMinimized(false)}>
            <View style={styles.miniAvatarWrap}>
              <UserAvatar
                src={activeCall.participantAvatar}
                name={activeCall.participantName}
                role={activeCall.participantRole}
                size="sm"
              />
              <View
                style={[
                  styles.miniStatusDot,
                  { backgroundColor: isReconnecting ? '#f59e0b' : '#10b981' },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniCallName} numberOfLines={1}>
                {activeCall.participantName}
              </Text>
              <Text style={styles.miniCallStatus} numberOfLines={1}>
                {e2eeState.safetyCode ? `E2EE · ${statusLabel}` : statusLabel}
              </Text>
            </View>
          </Pressable>

          <View style={styles.miniActions}>
            <Pressable
              onPress={toggleMute}
              style={[
                styles.miniIconBtn,
                { backgroundColor: isMuted ? '#e11d48' : 'rgba(255,255,255,0.14)' },
              ]}
            >
              {isMuted ? <MicOff size={16} color="#fff" /> : <Mic size={16} color="#fff" />}
            </Pressable>
            <Pressable
              onPress={() => setIsMinimized(false)}
              style={[styles.miniIconBtn, { backgroundColor: 'rgba(255,255,255,0.14)' }]}
            >
              <Maximize2 size={16} color="#fff" />
            </Pressable>
            <Pressable
              onPress={() => endCall('hangup')}
              style={[styles.miniIconBtn, { backgroundColor: '#e11d48' }]}
            >
              <PhoneOff size={16} color="#fff" />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Fullscreen Active Call Modal */}
      <Modal
        visible={Boolean(activeCall) && !isMinimized}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!isTerminal) setIsMinimized(true);
        }}
      >
        <View
          style={[
            styles.fullscreenCallContainer,
            { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {/* Top Bar */}
          <View style={styles.callTopBar}>
            <View style={styles.callTopParticipant}>
              <View
                style={[
                  styles.liveIndicatorDot,
                  {
                    backgroundColor: isTerminal
                      ? '#f43f5e'
                      : isReconnecting
                        ? '#f59e0b'
                        : isConnected
                          ? '#10b981'
                          : '#0891b2',
                  },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.topBarName} numberOfLines={1}>
                  {activeCall?.participantName || 'Participant'}
                </Text>
                <Text
                  style={[
                    styles.topBarTimer,
                    { color: isReconnecting ? '#fcd34d' : isConnected ? '#34d399' : '#94a3b8' },
                  ]}
                >
                  {statusLabel}
                </Text>
              </View>
            </View>

            <View style={styles.callTopActions}>
              <Pressable
                onPress={() => setShowE2eeCard((prev) => !prev)}
                style={[
                  styles.e2eeHeaderBtn,
                  e2eeState.active ? styles.e2eeHeaderBtnActive : null,
                ]}
              >
                <ShieldCheck size={14} color={e2eeState.active ? '#34d399' : '#22d3ee'} />
                <Text
                  style={[
                    styles.e2eeHeaderBtnText,
                    { color: e2eeState.active ? '#a7f3d0' : '#cbd5e1' },
                  ]}
                >
                  {e2eeState.safetyCode ? e2eeState.safetyCode : 'E2EE'}
                </Text>
              </Pressable>

              {!isTerminal ? (
                <Pressable
                  onPress={() => setIsMinimized(true)}
                  style={styles.minimizeBtn}
                  hitSlop={8}
                >
                  <Minimize2 size={18} color="#e2e8f0" />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Main Call Stage */}
          <View style={styles.callStage}>
            {showRemoteVideo && RTCView ? (
              <RTCView
                streamURL={remoteStreamUrl}
                objectFit="cover"
                zOrder={0}
                style={StyleSheet.absoluteFill}
              />
            ) : showLocalFullscreen && RTCView ? (
              <>
                <RTCView
                  streamURL={localStreamUrl}
                  objectFit="cover"
                  mirror={facingMode === 'user'}
                  zOrder={0}
                  style={StyleSheet.absoluteFill}
                />
                <View style={[StyleSheet.absoluteFill, styles.localFullscreenScrim]} pointerEvents="none" />
              </>
            ) : null}

            {!showRemoteVideo ? (
              <View
                style={[
                  styles.stageAvatarWrap,
                  showLocalFullscreen ? styles.stageAvatarFloating : null,
                ]}
              >
                <View style={styles.stageAvatarRing}>
                  <UserAvatar
                    src={activeCall?.participantAvatar}
                    name={activeCall?.participantName}
                    role={activeCall?.participantRole}
                    size="2xl"
                  />
                </View>
                <Text style={styles.callName}>{activeCall?.participantName}</Text>
                <Text style={styles.callTimer}>{statusLabel}</Text>
                {isConnected && isVideoCall && peerMediaState.videoEnabled === false ? (
                  <Text style={styles.stageSubStatus}>Camera turned off by participant</Text>
                ) : null}
              </View>
            ) : null}

            {/* Expandable E2EE Verification Popover */}
            {showE2eeCard ? (
              <View style={styles.e2eeVerifyCard}>
                <View style={styles.e2eeVerifyHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Lock size={14} color="#34d399" />
                    <Text style={styles.e2eeVerifyTitle}>End-to-End Encrypted Call</Text>
                  </View>
                  <Pressable onPress={() => setShowE2eeCard(false)} hitSlop={8}>
                    <X size={16} color="#94a3b8" />
                  </Pressable>
                </View>
                <Text style={styles.e2eeVerifyBody}>
                  Voice & video packets are encrypted peer-to-peer using WebRTC {e2eeState.protocol}.
                </Text>
                {e2eeState.safetyCode ? (
                  <View style={styles.safetyCodeBox}>
                    <View>
                      <Text style={styles.safetyCodeLabel}>SAFETY VERIFICATION CODE</Text>
                      <Text style={styles.safetyCodeValue}>{e2eeState.safetyCode}</Text>
                    </View>
                    {e2eeState.fingerprintTag ? (
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.safetyCodeLabel}>SESSION DIGEST</Text>
                        <Text style={styles.safetyDigestValue}>{e2eeState.fingerprintTag}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <Text style={styles.e2eePendingText}>
                    Exchanging DTLS certificates once peer media connects...
                  </Text>
                )}
              </View>
            ) : null}

            {/* Peer Muted Badge */}
            {isConnected && peerMediaState.audioEnabled === false ? (
              <View style={styles.peerMutedBanner}>
                <MicOff size={13} color="#fda4af" />
                <Text style={styles.peerMutedText}>
                  {activeCall?.participantName} muted microphone
                </Text>
              </View>
            ) : null}

            {/* Switch to Video Request Banner */}
            {upgradeState === 'incoming_request' ? (
              <View style={styles.upgradeBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.upgradeTitle}>Switch to Video Call?</Text>
                  <Text style={styles.upgradeSub}>
                    {activeCall?.participantName} wants to enable video
                  </Text>
                </View>
                <Pressable
                  onPress={() => respondToVideoUpgrade(false)}
                  style={styles.upgradeDeclineBtn}
                >
                  <Text style={styles.upgradeDeclineText}>Decline</Text>
                </Pressable>
                <Pressable
                  onPress={() => respondToVideoUpgrade(true)}
                  style={styles.upgradeAcceptBtn}
                >
                  <Text style={styles.upgradeAcceptText}>Accept</Text>
                </Pressable>
              </View>
            ) : null}

            {upgradeState === 'outgoing_pending' ? (
              <View style={styles.peerMutedBanner}>
                <Video size={13} color="#67e8f9" />
                <Text style={[styles.peerMutedText, { color: '#67e8f9' }]}>
                  Requesting video switch...
                </Text>
              </View>
            ) : null}

            {/* Corner Local Video Preview once remote video or camera-off view is active */}
            {isVideoCall && !isTerminal && !showLocalFullscreen ? (
              <View style={styles.selfPreviewCard}>
                {RTCView && !isVideoOff && localStreamUrl && hasLocalVideoTrack ? (
                  <RTCView
                    streamURL={localStreamUrl}
                    objectFit="cover"
                    mirror={facingMode === 'user'}
                    zOrder={1}
                    style={StyleSheet.absoluteFill}
                  />
                ) : (
                  <View style={styles.selfPreviewOff}>
                    <UserAvatar src={user?.avatar} name={user?.name} size="sm" />
                    <Text style={styles.selfPreviewOffText}>Cam off</Text>
                  </View>
                )}
                <View style={styles.selfPreviewYouBadge}>
                  <Text style={styles.selfPreviewYouText}>You</Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* WhatsApp-Style Bottom Controls Dock */}
          <View style={styles.callControlsWrapper}>
            <View style={styles.whatsappControlsDock}>
              <Pressable
                onPress={toggleSpeaker}
                disabled={isTerminal}
                style={[
                  styles.controlBtn,
                  { backgroundColor: isSpeakerOn ? '#ffffff' : 'rgba(255,255,255,0.12)' },
                ]}
              >
                {isSpeakerOn ? (
                  <Volume2 size={21} color="#0f172a" />
                ) : (
                  <VolumeX size={21} color="#ffffff" />
                )}
              </Pressable>

              {isVideoCall ? (
                <>
                  <Pressable
                    onPress={toggleCamera}
                    disabled={isTerminal}
                    style={[
                      styles.controlBtn,
                      { backgroundColor: isVideoOff ? '#ffffff' : 'rgba(255,255,255,0.12)' },
                    ]}
                  >
                    {isVideoOff ? (
                      <VideoOff size={21} color="#0f172a" />
                    ) : (
                      <Video size={21} color="#ffffff" />
                    )}
                  </Pressable>

                  <Pressable
                    onPress={switchCamera}
                    disabled={isTerminal}
                    style={[styles.controlBtn, { backgroundColor: 'rgba(255,255,255,0.12)' }]}
                  >
                    <SwitchCamera size={21} color="#ffffff" />
                  </Pressable>
                </>
              ) : (
                <Pressable
                  onPress={requestUpgradeToVideo}
                  disabled={isTerminal || upgradeState === 'outgoing_pending'}
                  style={[
                    styles.controlBtn,
                    {
                      backgroundColor:
                        upgradeState === 'outgoing_pending'
                          ? BRAND_COLORS.brandCyan
                          : 'rgba(255,255,255,0.12)',
                      opacity: !webrtcSupported ? 0.5 : 1,
                    },
                  ]}
                >
                  <Video size={21} color="#ffffff" />
                </Pressable>
              )}

              <Pressable
                onPress={toggleMute}
                disabled={isTerminal}
                style={[
                  styles.controlBtn,
                  { backgroundColor: isMuted ? '#ffffff' : 'rgba(255,255,255,0.12)' },
                ]}
              >
                {isMuted ? <MicOff size={21} color="#0f172a" /> : <Mic size={21} color="#ffffff" />}
              </Pressable>

              <Pressable
                onPress={() => endCall('hangup')}
                style={[styles.controlBtn, { backgroundColor: '#ef4444' }]}
              >
                <PhoneOff size={22} color="#ffffff" />
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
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
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incomingCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 10,
    padding: 24,
    borderRadius: 28,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  e2eeHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    marginBottom: 4,
  },
  e2eeHeaderPillText: {
    color: '#a7f3d0',
    fontSize: 11,
    fontWeight: '700',
  },
  incomingAvatarRing: {
    padding: 6,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    marginVertical: 6,
  },
  miniCallBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9990,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(8, 145, 178, 0.4)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  miniCallInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniAvatarWrap: {
    position: 'relative',
  },
  miniStatusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#0f172a',
  },
  miniCallName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  miniCallStatus: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '600',
  },
  miniActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenCallContainer: {
    flex: 1,
    backgroundColor: '#060914',
  },
  callTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.14)',
    gap: 10,
  },
  callTopParticipant: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveIndicatorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  topBarName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  topBarTimer: {
    fontSize: 12,
    fontWeight: '600',
  },
  callTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  e2eeHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  e2eeHeaderBtnActive: {
    backgroundColor: 'rgba(6, 78, 59, 0.72)',
    borderColor: 'rgba(16, 185, 129, 0.45)',
  },
  e2eeHeaderBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  minimizeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callStage: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  stageAvatarWrap: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 28,
  },
  stageAvatarRing: {
    padding: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(8, 145, 178, 0.45)',
    marginBottom: 4,
  },
  stageSubStatus: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  stageCompatHint: {
    color: '#94a3b8',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
  },
  e2eeVerifyCard: {
    position: 'absolute',
    top: 12,
    right: 12,
    left: 12,
    zIndex: 30,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
    gap: 8,
  },
  e2eeVerifyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  e2eeVerifyTitle: {
    color: '#6ee7b7',
    fontSize: 12,
    fontWeight: '800',
  },
  e2eeVerifyBody: {
    color: '#cbd5e1',
    fontSize: 11,
    lineHeight: 16,
  },
  safetyCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  safetyCodeLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  safetyCodeValue: {
    color: '#6ee7b7',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 2,
  },
  safetyDigestValue: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  e2eePendingText: {
    color: '#67e8f9',
    fontSize: 11,
    fontWeight: '600',
  },
  peerMutedBanner: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.45)',
  },
  peerMutedText: {
    color: '#fda4af',
    fontSize: 11,
    fontWeight: '700',
  },
  upgradeBanner: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    zIndex: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(8, 145, 178, 0.5)',
  },
  upgradeTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  upgradeSub: {
    color: '#94a3b8',
    fontSize: 11,
  },
  upgradeDeclineBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#1e293b',
  },
  upgradeDeclineText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  upgradeAcceptBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#10b981',
  },
  upgradeAcceptText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  selfPreviewCard: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    width: 108,
    height: 148,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  selfPreviewOff: {
    alignItems: 'center',
    gap: 6,
  },
  selfPreviewOffText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  selfPreviewYouBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  selfPreviewYouText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
  },
  callControlsWrapper: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: 'rgba(6, 9, 20, 0.94)',
    alignItems: 'center',
  },
  whatsappControlsDock: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 28,
    backgroundColor: '#1b2430',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  localFullscreenScrim: {
    backgroundColor: 'rgba(6, 9, 20, 0.42)',
  },
  stageAvatarFloating: {
    marginTop: -64,
    zIndex: 15,
  },
});
