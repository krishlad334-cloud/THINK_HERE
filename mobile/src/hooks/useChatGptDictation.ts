import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/services/apiClient';
import { triggerLightHaptic } from '@/utils/haptics';
import {
  ensureVoiceRecordingPermission,
  isExpoAudioAvailable,
  loadExpoAudio,
  setVoiceRecordingMode,
} from '@/utils/voiceAudio';

type ToastFn = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;

interface UseChatGptDictationOptions {
  disabled?: boolean;
  showToast: ToastFn;
  onTranscribed: (text: string) => void;
}

/**
 * ChatGPT-style voice dictation hook for Thought Share screens:
 * records spoken problem details and transcribes via `/api/ai/transcribe`
 * so the user can review and edit the text before tapping Send.
 */
export function useChatGptDictation({
  disabled = false,
  showToast,
  onTranscribed,
}: UseChatGptDictationOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<any | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const onTranscribedRef = useRef(onTranscribed);

  useEffect(() => {
    onTranscribedRef.current = onTranscribed;
  }, [onTranscribed]);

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

  const startDictation = useCallback(async () => {
    if (disabled || isListening || isTranscribing) return;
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
      showToast('Mic Unavailable', 'Microphone module is unavailable on this device.', 'error');
      return;
    }

    const granted = await ensureVoiceRecordingPermission();
    if (!granted) {
      showToast(
        'Microphone Permission Needed',
        'Allow Microphone access in Android Settings to dictate your problem.',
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
      setSeconds(0);
      setIsListening(true);

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
      }, 500);
    } catch (err: any) {
      await setVoiceRecordingMode(false);
      setIsListening(false);
      showToast('Dictation Error', err?.message || 'Could not start microphone.', 'error');
    }
  }, [disabled, isListening, isTranscribing, showToast]);

  const cancelDictation = useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    recorderRef.current = null;
    setIsListening(false);
    setSeconds(0);
    if (rec) {
      try {
        await rec.stop?.();
      } catch {
        // Ignore stop error
      }
    }
    await setVoiceRecordingMode(false);
  }, []);

  const finishDictation = useCallback(async () => {
    const rec = recorderRef.current;
    if (!rec || isTranscribing) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current = null;
    setIsListening(false);
    setSeconds(0);
    setIsTranscribing(true);

    try {
      await rec.stop?.();
      const uri = rec.uri;
      if (!uri) {
        showToast('Dictation Empty', 'No speech was recorded. Speak clearly and try again.', 'info');
        return;
      }

      const recordedFile = new File(uri);
      const base64 = await recordedFile.base64();
      const dataUrl = base64.startsWith('data:') ? base64 : `data:audio/m4a;base64,${base64}`;

      const res = await apiRequest<{ text?: string }>('/ai/transcribe', {
        method: 'POST',
        data: {
          mimeType: 'audio/m4a',
          dataBase64: dataUrl,
        },
      });

      const transcribedText = String(res?.data?.text || '').trim();
      if (!transcribedText) {
        showToast('No Speech Detected', 'Could not recognize words clearly. Please try again.', 'info');
        return;
      }
      onTranscribedRef.current(transcribedText);
    } catch (err: any) {
      showToast(
        'Speech Transcription Unavailable',
        err?.message || 'Add the /api/ai/transcribe endpoint on your backend to convert speech to text.',
        'error'
      );
    } finally {
      setIsTranscribing(false);
      await setVoiceRecordingMode(false);
    }
  }, [isTranscribing, showToast]);

  return {
    isListening,
    isTranscribing,
    seconds,
    startDictation,
    cancelDictation,
    finishDictation,
  };
}
