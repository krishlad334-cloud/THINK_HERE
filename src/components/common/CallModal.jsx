import React, { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneCall,
  PhoneOff,
  ShieldCheck,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';
import { useApp } from '../../context/useApp';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import { formatCallTimer } from '../../utils/callMediaHelpers';
import UserAvatar from './UserAvatar';
import VerifiedBadge from './VerifiedBadge';

export default function CallModal() {
  const { currentUser } = useApp();
  const {
    activeCall,
    localStream,
    remoteStream,
    remoteMediaTick,
    isMuted,
    isVideoOff,
    facingMode,
    isMinimized,
    setIsMinimized,
    callSeconds,
    connectionStatus,
    peerMediaState,
    upgradeState,
    e2eeState,
    endCall,
    toggleMute,
    toggleCamera,
    switchCamera,
    requestUpgradeToVideo,
    respondToVideoUpgrade,
  } = useCallAndSocket();

  if (!activeCall) return null;

  return (
    <ActiveCallWindow
      key={activeCall.callId || activeCall.startedAt || 'active-call'}
      activeCall={activeCall}
      currentUser={currentUser}
      localStream={localStream}
      remoteStream={remoteStream}
      remoteMediaTick={remoteMediaTick}
      isMuted={isMuted}
      isVideoOff={isVideoOff}
      facingMode={facingMode}
      isMinimized={isMinimized}
      setIsMinimized={setIsMinimized}
      callSeconds={callSeconds}
      connectionStatus={connectionStatus}
      peerMediaState={peerMediaState}
      upgradeState={upgradeState}
      e2eeState={e2eeState}
      endCall={endCall}
      toggleMute={toggleMute}
      toggleCamera={toggleCamera}
      switchCamera={switchCamera}
      requestUpgradeToVideo={requestUpgradeToVideo}
      respondToVideoUpgrade={respondToVideoUpgrade}
    />
  );
}

function ActiveCallWindow({
  activeCall,
  currentUser,
  localStream,
  remoteStream,
  remoteMediaTick,
  isMuted,
  isVideoOff,
  facingMode,
  isMinimized,
  setIsMinimized,
  callSeconds,
  connectionStatus,
  peerMediaState,
  upgradeState,
  e2eeState,
  endCall,
  toggleMute,
  toggleCamera,
  switchCamera,
  requestUpgradeToVideo,
  respondToVideoUpgrade,
}) {
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const stageRef = useRef(null);
  const selfPreviewRef = useRef(null);

  // Draggable corner self-preview offset relative to bottom-right anchor
  const [previewOffset, setPreviewOffset] = useState({ x: 0, y: 0 });
  const [showE2eeDetails, setShowE2eeDetails] = useState(false);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const dragStateRef = useRef(null);

  const isVideoCall = activeCall.callType === 'video';
  const isConnected = activeCall.status === 'connected';
  const isTerminalNotice = ['busy', 'rejected', 'missed', 'failed'].includes(activeCall.status);
  const isReconnecting = connectionStatus === 'reconnecting' || activeCall.status === 'reconnecting';

  const hasRemoteVideoTrack = Boolean(
    remoteMediaTick >= 0 &&
      remoteStream?.getVideoTracks?.().some((track) => track.readyState === 'live')
  );
  const hasLocalVideoTrack = Boolean(
    localStream?.getVideoTracks?.().some((track) => track.readyState === 'live')
  );
  const showRemoteVideo =
    isVideoCall && !isTerminalNotice && hasRemoteVideoTrack && peerMediaState.videoEnabled !== false;
  const showLocalFullscreen =
    isVideoCall &&
    !showRemoteVideo &&
    !isTerminalNotice &&
    !isVideoOff &&
    hasLocalVideoTrack &&
    !(isConnected && peerMediaState.videoEnabled === false);

  // Bind remote video stream (never muted)
  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (el.srcObject !== (remoteStream || null)) {
      el.srcObject = remoteStream || null;
    }
    el.muted = false;
    if (remoteStream) {
      el.play()
        .then(() => setAudioAutoplayBlocked(false))
        .catch(() => setAudioAutoplayBlocked(true));
    }
  }, [remoteStream, remoteMediaTick, isMinimized, isVideoCall, showRemoteVideo]);

  // Bind remote audio element for audio calls (or when remote video element isn't mounted)
  useEffect(() => {
    const el = remoteAudioRef.current;
    if (!el) return;
    if (el.srcObject !== (remoteStream || null)) {
      el.srcObject = remoteStream || null;
    }
    el.muted = false;
    if (remoteStream) {
      el.play()
        .then(() => setAudioAutoplayBlocked(false))
        .catch(() => setAudioAutoplayBlocked(true));
    }
  }, [remoteStream, remoteMediaTick, isMinimized, isVideoCall]);

  const handleResumeBlockedAudio = () => {
    setAudioAutoplayBlocked(false);
    remoteVideoRef.current?.play?.().catch(() => {});
    remoteAudioRef.current?.play?.().catch(() => {});
  };

  // Bind local preview video stream (always muted to prevent feedback)
  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    if (el.srcObject !== (localStream || null)) {
      el.srcObject = localStream || null;
    }
    el.muted = true;
    if (localStream) {
      el.play().catch(() => {});
    }
  }, [localStream, isMinimized, isVideoCall, isVideoOff, hasLocalVideoTrack, showRemoteVideo, showLocalFullscreen]);

  const handleSelfPointerDown = (e) => {
    if (!stageRef.current || !selfPreviewRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: previewOffset.x,
      originY: previewOffset.y,
    };
  };

  const handleSelfPointerMove = (e) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    const box = selfPreviewRef.current;
    if (!drag || !stage || !box) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const maxMoveX = Math.max(0, stage.clientWidth - box.clientWidth - 24);
    const maxMoveY = Math.max(0, stage.clientHeight - box.clientHeight - 24);

    // Anchored at bottom-right: negative offsets move left/up
    const clampedX = Math.max(-maxMoveX, Math.min(0, drag.originX + dx));
    const clampedY = Math.max(-maxMoveY, Math.min(0, drag.originY + dy));
    setPreviewOffset({ x: clampedX, y: clampedY });
  };

  const handleSelfPointerUp = (e) => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const statusLabel = (() => {
    if (activeCall.statusText) return activeCall.statusText;
    if (isReconnecting) return 'Reconnecting...';
    if (isConnected) return formatCallTimer(callSeconds);
    if (activeCall.status === 'ringing') return 'Ringing...';
    if (activeCall.status === 'connecting') return 'Connecting...';
    return 'Calling...';
  })();

  const isConsultant = activeCall.participantRole === 'consultant';

  // Minimized Floating Picture-in-Picture Mode
  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 z-[70] animate-in fade-in zoom-in-95 duration-150">
        {!isVideoCall && <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />}

        {isVideoCall ? (
          <div
            onClick={() => setIsMinimized(false)}
            className="relative w-56 h-40 sm:w-64 sm:h-44 rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl overflow-hidden flex flex-col justify-between text-white cursor-pointer"
          >
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${
                showRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
            {!showRemoteVideo && (
              <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col items-center justify-center p-2">
                <UserAvatar
                  src={activeCall.participantAvatar}
                  name={activeCall.participantName}
                  role={activeCall.participantRole}
                  size="lg"
                  className="ring-2 ring-[#0891b2]/50"
                />
                {isConnected && peerMediaState.videoEnabled === false && (
                  <span className="mt-1.5 text-[10px] text-slate-400">Camera off</span>
                )}
              </div>
            )}

            <div className="relative z-10 flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-b from-black/75 to-transparent">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{activeCall.participantName}</p>
                <p className="text-[10px] text-emerald-300 font-mono">{statusLabel}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMinimized(false);
                }}
                className="p-1.5 rounded-lg bg-black/50 hover:bg-black/80 text-white transition-colors cursor-pointer"
                title="Expand Call"
                aria-label="Expand Call"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 flex items-center justify-center gap-2.5 px-2.5 py-2 bg-gradient-to-t from-black/80 to-transparent"
            >
              <button
                type="button"
                onClick={toggleMute}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  isMuted ? 'bg-rose-500 text-white' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => endCall('hangup')}
                className="p-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
                aria-label="End call"
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="w-72 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-slate-700/90 shadow-2xl p-3 text-white flex items-center gap-3">
            <div className="relative flex-shrink-0">
              <UserAvatar
                src={activeCall.participantAvatar}
                name={activeCall.participantName}
                role={activeCall.participantRole}
                size="md"
                className="ring-2 ring-emerald-500/50"
              />
              {isConnected && (
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-slate-900" />
              )}
            </div>

            <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setIsMinimized(false)}>
              <p className="text-xs font-bold truncate">{activeCall.participantName}</p>
              <p
                className={`text-[11px] font-mono truncate ${
                  isReconnecting ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {statusLabel}
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  isMuted ? 'bg-rose-500 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                title="Expand Call"
                aria-label="Expand Call"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => endCall('hangup')}
                className="p-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
                aria-label="End call"
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`Call with ${activeCall.participantName}`}
    >
      {!isVideoCall && <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />}

      <div className="relative w-full h-full sm:max-w-4xl sm:h-[640px] sm:max-h-[92dvh] bg-slate-900 sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border-0 sm:border border-slate-800">
        {/* Top Call Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 z-20 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-2.5 w-2.5 relative flex-shrink-0">
              {!isTerminalNotice && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    isReconnecting ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  isTerminalNotice
                    ? 'bg-rose-500'
                    : isReconnecting
                      ? 'bg-amber-500'
                      : isConnected
                        ? 'bg-emerald-500'
                        : 'bg-cyan-400'
                }`}
              />
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-white font-semibold text-sm truncate">
                  {activeCall.participantName}
                </h3>
                {isConsultant && <VerifiedBadge size="sm" />}
              </div>
              <p
                className={`text-xs font-mono ${
                  isTerminalNotice
                    ? 'text-rose-300'
                    : isReconnecting
                      ? 'text-amber-300'
                      : isConnected
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                }`}
              >
                {statusLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowE2eeDetails((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                e2eeState?.active
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                  : 'bg-slate-800/90 border-slate-700/70 text-slate-300 hover:bg-slate-800'
              }`}
              title="View end-to-end encryption details"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#0891b2]" />
              <span className="hidden xs:inline sm:inline">
                {e2eeState?.safetyCode ? `E2EE · ${e2eeState.safetyCode}` : 'End-to-End WebRTC'}
              </span>
              <span className="xs:hidden sm:hidden">
                {e2eeState?.safetyCode ? e2eeState.safetyCode : 'E2EE'}
              </span>
            </button>

            {!isTerminalNotice && (
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                title="Minimize to Floating Window"
                aria-label="Minimize call"
              >
                <Minimize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Minimize</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Call Stage */}
        <div
          ref={stageRef}
          className="flex-1 relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center overflow-hidden"
        >
          {/* Remote Video Stream when active */}
          {isVideoCall && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                showRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          )}

          {showLocalFullscreen && (
            <>
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/20 to-slate-950/80 pointer-events-none" />
            </>
          )}

          {!showRemoteVideo && (
            <div
              className={`relative z-10 flex flex-col items-center justify-center text-center px-6 ${
                showLocalFullscreen ? '-translate-y-12' : ''
              }`}
            >
              <div className="relative mb-5">
                {!isTerminalNotice && (
                  <>
                    <div className="absolute -inset-4 rounded-full border border-[#0891b2]/25 animate-ping pointer-events-none" />
                    <div className="absolute -inset-2 rounded-full border border-[#0891b2]/45 animate-pulse pointer-events-none" />
                  </>
                )}
                <UserAvatar
                  src={activeCall.participantAvatar}
                  name={activeCall.participantName}
                  role={activeCall.participantRole}
                  size="3xl"
                  className="ring-4 ring-slate-800 shadow-2xl relative z-10"
                />
              </div>

              <h2 className="text-white text-xl sm:text-2xl font-bold">
                {activeCall.participantName}
              </h2>

              <p className="text-slate-300 text-sm mt-1.5 flex items-center gap-1.5">
                {isVideoCall ? (
                  <Video className="w-4 h-4 text-cyan-400" />
                ) : (
                  <PhoneCall className="w-4 h-4 text-emerald-400" />
                )}
                <span>
                  {isConnected && isVideoCall && peerMediaState.videoEnabled === false
                    ? 'Camera off'
                    : statusLabel}
                </span>
              </p>

              {isConnected && !isVideoCall && (
                <div className="flex items-center gap-1.5 mt-6">
                  {[14, 26, 40, 22, 36, 18, 30, 44, 24, 14].map((h, i) => (
                    <div
                      key={i}
                      style={{ height: `${h}px` }}
                      className="w-1 bg-emerald-400/80 rounded-full animate-pulse"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {showE2eeDetails && (
            <div className="absolute top-3 right-3 z-30 w-72 max-w-[calc(100%-1.5rem)] rounded-2xl bg-slate-900/95 border border-emerald-500/40 p-3.5 shadow-2xl backdrop-blur-md text-left">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-bold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>End-to-End Encrypted Call</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowE2eeDetails(false)}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Audio and video streams are peer-to-peer encrypted using WebRTC{' '}
                <span className="font-semibold text-white">{e2eeState?.protocol || 'DTLS-SRTP'}</span>.
              </p>
              {e2eeState?.safetyCode ? (
                <div className="mt-2.5 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Safety Code
                    </p>
                    <p className="text-base font-mono font-bold text-emerald-300 tracking-widest">
                      {e2eeState.safetyCode}
                    </p>
                  </div>
                  {e2eeState.fingerprintTag && (
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Digest</p>
                      <p className="text-[11px] font-mono text-slate-300">
                        {e2eeState.fingerprintTag}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-cyan-300">
                  Verifying DTLS session keys once connected...
                </p>
              )}
              <p className="mt-2 text-[10px] text-slate-400">
                Compare this code with {activeCall.participantName} to confirm zero interception.
              </p>
            </div>
          )}

          {/* Peer Muted Badge */}
          {isConnected && peerMediaState.audioEnabled === false && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 shadow-lg backdrop-blur-sm">
              <MicOff className="w-3.5 h-3.5 text-rose-400" />
              <span>{activeCall.participantName} muted microphone</span>
            </div>
          )}

          {/* Incoming Switch-to-Video Request Prompt */}
          {upgradeState === 'incoming_request' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-md bg-slate-900/95 border border-[#0891b2]/50 rounded-2xl p-3.5 shadow-2xl backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-left">
                <div className="p-2 rounded-xl bg-[#0891b2]/20 text-cyan-300">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Switch to Video Call?</p>
                  <p className="text-[11px] text-slate-400">
                    {activeCall.participantName} wants to turn on video
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => respondToVideoUpgrade(false)}
                  className="flex-1 sm:flex-initial px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => respondToVideoUpgrade(true)}
                  className="flex-1 sm:flex-initial px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold cursor-pointer"
                >
                  Accept
                </button>
              </div>
            </div>
          )}

          {audioAutoplayBlocked && remoteStream && (
            <button
              type="button"
              onClick={handleResumeBlockedAudio}
              className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold shadow-xl cursor-pointer"
            >
              Tap to Enable Call Sound
            </button>
          )}

          {upgradeState === 'outgoing_pending' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/40 text-cyan-300 text-xs font-semibold shadow-lg">
              Requesting video switch...
            </div>
          )}

          {isVideoCall && !isTerminalNotice && !showLocalFullscreen && (
            <div
              ref={selfPreviewRef}
              onPointerDown={handleSelfPointerDown}
              onPointerMove={handleSelfPointerMove}
              onPointerUp={handleSelfPointerUp}
              onPointerCancel={handleSelfPointerUp}
              style={{
                transform: `translate3d(${previewOffset.x}px, ${previewOffset.y}px, 0)`,
              }}
              className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 w-28 h-36 sm:w-44 sm:h-32 bg-slate-800 rounded-2xl border border-slate-700/90 overflow-hidden shadow-2xl flex items-center justify-center z-20 cursor-grab active:cursor-grabbing touch-none select-none"
              title="Drag to move your video preview"
            >
              {!isVideoOff && hasLocalVideoTrack ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover pointer-events-none ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                />
              ) : (
                <div className="text-center p-2 pointer-events-none">
                  <UserAvatar
                    src={currentUser?.avatar || currentUser?.profileImage}
                    name={currentUser?.name}
                    size="sm"
                    className="mx-auto mb-1 opacity-85"
                  />
                  <p className="text-[10px] text-slate-400">Camera off</p>
                </div>
              )}

              <span className="absolute top-1.5 left-1.5 text-[10px] bg-black/65 px-1.5 py-0.5 rounded-md text-white font-medium pointer-events-none">
                You
              </span>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="px-4 sm:px-6 py-4 bg-slate-950/95 border-t border-slate-800 flex items-center justify-between z-20">
          <div className="text-xs text-slate-400 hidden sm:block">
            {isVideoCall ? 'HD Video Call' : 'Voice Call'}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 mx-auto sm:mx-0">
            <button
              type="button"
              onClick={toggleMute}
              disabled={isTerminalNotice}
              className={`p-3.5 rounded-full transition-all cursor-pointer disabled:opacity-40 ${
                isMuted
                  ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 ring-1 ring-rose-500/40'
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
              title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              aria-label={isMuted ? 'Unmute Mic' : 'Mute Mic'}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {isVideoCall ? (
              <>
                <button
                  type="button"
                  onClick={toggleCamera}
                  disabled={isTerminalNotice}
                  className={`p-3.5 rounded-full transition-all cursor-pointer disabled:opacity-40 ${
                    isVideoOff
                      ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 ring-1 ring-rose-500/40'
                      : 'bg-slate-800 text-white hover:bg-slate-700'
                  }`}
                  title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
                  aria-label={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
                >
                  {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>

                <button
                  type="button"
                  onClick={switchCamera}
                  disabled={isTerminalNotice}
                  className="p-3.5 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition-all cursor-pointer disabled:opacity-40"
                  title="Switch Camera"
                  aria-label="Switch Camera"
                >
                  <SwitchCamera className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={requestUpgradeToVideo}
                disabled={isTerminalNotice || upgradeState === 'outgoing_pending'}
                className="p-3.5 sm:px-4 sm:py-3.5 rounded-full bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-40"
                title="Switch to Video Call"
                aria-label="Switch to Video Call"
              >
                <Video className="w-5 h-5" />
                <span className="hidden sm:inline">Video</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => endCall('hangup')}
              className="px-5 py-3.5 rounded-full bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-bold flex items-center gap-2 shadow-lg shadow-rose-600/30 transition-all ml-1 cursor-pointer ring-1 ring-rose-300/20"
              title="End Call"
              aria-label="End Call"
            >
              <PhoneOff className="w-5 h-5" />
              <span className="text-xs sm:text-sm hidden sm:inline">End</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 hidden sm:block">
            {isConnected ? formatCallTimer(callSeconds) : statusLabel}
          </div>
        </div>
      </div>
    </div>
  );
}
