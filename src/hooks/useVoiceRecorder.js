import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadAttachmentFile } from '../utils/thinkStorage';

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

function resolveSupportedAudioMime() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return '';
  }
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  return MIME_CANDIDATES.find((type) => window.MediaRecorder.isTypeSupported(type)) || '';
}

function extensionForMime(mimeType = '') {
  const lower = String(mimeType).toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

/**
 * Browser MediaRecorder hook for recording, canceling, and uploading real voice messages.
 */
export function useVoiceRecorder({ onVoiceUploaded, onError } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const modeRef = useRef('idle'); // 'idle' | 'recording' | 'cancel' | 'send'

  const onVoiceUploadedRef = useRef(onVoiceUploaded);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onVoiceUploadedRef.current = onVoiceUploaded;
    onErrorRef.current = onError;
  }, [onVoiceUploaded, onError]);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop failure
        }
      });
      streamRef.current = null;
    }
    recorderRef.current = null;
    chunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      modeRef.current = 'cancel';
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore unmount stop error
        }
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  const startRecording = useCallback(async () => {
    if (isRecording || isUploadingVoice) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window === 'undefined' ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      onErrorRef.current?.(
        'Voice recording requires a modern HTTPS browser with microphone support.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const chosenMime = resolveSupportedAudioMime();
      const recorder = chosenMime
        ? new window.MediaRecorder(stream, { mimeType: chosenMime })
        : new window.MediaRecorder(stream);

      chunksRef.current = [];
      modeRef.current = 'recording';
      startedAtRef.current = Date.now();
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupStreams();
        setIsRecording(false);
        setRecordingSeconds(0);
        onErrorRef.current?.('Microphone recording failed. Please try again.');
      };

      recorder.onstop = async () => {
        const finishMode = modeRef.current;
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const recordedType = recorder.mimeType || chosenMime || 'audio/webm';
        const blobs = [...chunksRef.current];
        cleanupStreams();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (finishMode !== 'send') {
          return;
        }

        const audioBlob = new Blob(blobs, { type: recordedType.split(';')[0] || 'audio/webm' });
        if (!audioBlob || audioBlob.size === 0) {
          onErrorRef.current?.('No audio was captured. Hold and speak clearly, then tap Send.');
          return;
        }

        const ext = extensionForMime(recordedType);
        const fileName = `Voice-Note-${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.${ext}`;
        const audioFile = new File([audioBlob], fileName, {
          type: recordedType.split(';')[0] || 'audio/webm',
        });

        setIsUploadingVoice(true);
        try {
          const uploaded = await uploadAttachmentFile(audioFile);
          await onVoiceUploadedRef.current?.(
            { ...uploaded, type: 'audio' },
            durationSec
          );
        } catch (err) {
          onErrorRef.current?.(
            err?.message || 'Could not upload voice message. Check connection or file format.'
          );
        } finally {
          setIsUploadingVoice(false);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setRecordingSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
      }, 500);
    } catch (err) {
      cleanupStreams();
      setIsRecording(false);
      setRecordingSeconds(0);
      const isDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      onErrorRef.current?.(
        isDenied
          ? 'Please allow Microphone access in your browser site settings to send voice messages.'
          : err?.message || 'Could not start microphone recording.'
      );
    }
  }, [cleanupStreams, isRecording, isUploadingVoice]);

  const cancelRecording = useCallback(() => {
    modeRef.current = 'cancel';
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cleanupStreams();
        setIsRecording(false);
        setRecordingSeconds(0);
      }
    } else {
      cleanupStreams();
      setIsRecording(false);
      setRecordingSeconds(0);
    }
  }, [cleanupStreams]);

  const stopAndSendRecording = useCallback(() => {
    if (!recorderRef.current || recorderRef.current.state === 'inactive') {
      cleanupStreams();
      setIsRecording(false);
      return;
    }
    modeRef.current = 'send';
    try {
      recorderRef.current.stop();
    } catch {
      cleanupStreams();
      setIsRecording(false);
      onErrorRef.current?.('Could not finalize voice recording.');
    }
  }, [cleanupStreams]);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopAndSendRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopAndSendRecording]);

  return {
    isRecording,
    recordingSeconds,
    isUploadingVoice,
    startRecording,
    cancelRecording,
    stopAndSendRecording,
    toggleRecording,
  };
}
