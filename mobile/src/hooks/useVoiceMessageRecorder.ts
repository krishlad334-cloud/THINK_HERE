import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { Attachment } from '@/types';
import { triggerLightHaptic } from '@/utils/haptics';
import {
  ensureVoiceRecordingPermission,
  isExpoAudioAvailable,
  loadExpoAudio,
  setVoiceRecordingMode,
} from '@/utils/voiceAudio';

type ToastFn = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;

interface UseVoiceMessageRecorderOptions {
  disabled?: boolean;
  showToast: ToastFn;
  onVoiceUploaded: (attachment: Attachment, durationSeconds: number) => Promise<void>;
}

/**
 * Modular WhatsApp-style voice recording lifecycle hook backed by expo-audio.
 */
export function useVoiceMessageRecorder({
  disabled = false,
  showToast,
  onVoiceUploaded,
}: UseVoiceMessageRecorderOptions) {
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [isSendingVoice, setIsSendingVoice] = useState(false);

  const recorderRef = useRef<any | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const onUploadedRef = useRef(onVoiceUploaded);

  useEffect(() => {
    onUploadedRef.current = onVoiceUploaded;
  }, [onVoiceUploaded]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current) {
        try {
          recorderRef.current.stop?.();
        } catch {
          // Ignore unmount stop failure
        }
        recorderRef.current = null;
      }
      setVoiceRecordingMode(false);
    };
  }, []);

  const startVoiceRecording = useCallback(async () => {
    if (disabled || isRecordingVoice || isSendingVoice) return;
    if (!isExpoAudioAvailable()) {
      showToast(
        'Voice needs the current APK',
        'This install does not include the microphone module. Install the latest preview APK, then try again.',
        'info'
      );
      return;
    }

    const audioMod = loadExpoAudio();
    if (!audioMod?.AudioModule?.AudioRecorder) {
      showToast('Voice Unavailable', 'Voice recording module is unavailable on this device.', 'error');
      return;
    }

    const granted = await ensureVoiceRecordingPermission();
    if (!granted) {
      showToast(
        'Microphone Permission Needed',
        'Allow Microphone access in Android Settings to send voice messages.',
        'warning'
      );
      return;
    }

    try {
      triggerLightHaptic();
      await setVoiceRecordingMode(true);
      const recorder = new audioMod.AudioModule.AudioRecorder(
        audioMod.RecordingPresets.HIGH_QUALITY
      );
      await recorder.prepareToRecordAsync();
      recorder.record();

      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setVoiceSeconds(0);
      setIsRecordingVoice(true);

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setVoiceSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
      }, 500);
    } catch (err: any) {
      await setVoiceRecordingMode(false);
      setIsRecordingVoice(false);
      showToast('Voice Error', err?.message || 'Could not start voice recording.', 'error');
    }
  }, [disabled, isRecordingVoice, isSendingVoice, showToast]);

  const cancelVoiceRecording = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    recorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceSeconds(0);
    if (rec) {
      try {
        await rec.stop?.();
      } catch {
        // Ignore stop failure
      }
    }
    await setVoiceRecordingMode(false);
  }, []);

  const sendVoiceRecording = useCallback(async () => {
    const rec = recorderRef.current;
    if (!rec || isSendingVoice) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const durSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    recorderRef.current = null;
    setIsRecordingVoice(false);
    setVoiceSeconds(0);
    setIsSendingVoice(true);

    try {
      await rec.stop?.();
      const uri = rec.uri;
      if (!uri) {
        showToast('Voice Error', 'No audio recording was captured.', 'error');
        return;
      }

      const recordedFile = new File(uri);
      const base64 = await recordedFile.base64();
      const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
      const uploaded = await uploadBase64Attachment({
        name: `Voice-Note-${stamp}.m4a`,
        mimeType: 'audio/m4a',
        sizeBytes: recordedFile.size || undefined,
        base64,
      });

      await onUploadedRef.current({ ...uploaded, type: 'audio' }, durSec);
    } catch (err: any) {
      showToast(
        'Voice Send Failed',
        err?.message || 'Could not upload voice message. Please retry.',
        'error'
      );
    } finally {
      setIsSendingVoice(false);
      await setVoiceRecordingMode(false);
    }
  }, [isSendingVoice, showToast]);

  return {
    isRecordingVoice,
    voiceSeconds,
    isSendingVoice,
    startVoiceRecording,
    cancelVoiceRecording,
    sendVoiceRecording,
  };
}
