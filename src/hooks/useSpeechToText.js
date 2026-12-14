import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../utils/apiClient';

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read recorded speech audio.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(blob);
  });
}

/**
 * ChatGPT-style speech-to-text hook for Thought Share inputs.
 * Streams live Web Speech Recognition directly into the text input without duplicating
 * interim phrases, and falls back to MediaRecorder + `/api/ai/transcribe` when needed.
 */
export function useSpeechToText({ onTranscript, onLiveValue, getCurrentValue, onError } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const baseTextRef = useRef('');
  const finalChunkRef = useRef('');
  const modeRef = useRef('idle'); // 'idle' | 'speech' | 'media'
  const mediaFinishActionRef = useRef('transcribe'); // 'transcribe' | 'cancel'

  const onTranscriptRef = useRef(onTranscript);
  const onLiveValueRef = useRef(onLiveValue);
  const getCurrentValueRef = useRef(getCurrentValue);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onLiveValueRef.current = onLiveValue;
    getCurrentValueRef.current = getCurrentValue;
    onErrorRef.current = onError;
  }, [onTranscript, onLiveValue, getCurrentValue, onError]);

  const cleanupAll = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop failure
        }
      });
      streamRef.current = null;
    }
    recognitionRef.current = null;
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    modeRef.current = 'idle';
  }, []);

  useEffect(() => {
    return () => {
      mediaFinishActionRef.current = 'cancel';
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors
        }
      }
      cleanupAll();
    };
  }, [cleanupAll]);

  const startTimer = useCallback(() => {
    startedAtRef.current = Date.now();
    setRecordingSeconds(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setRecordingSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
    }, 500);
  }, []);

  const startMediaFallback = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window === 'undefined' ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      onErrorRef.current?.('Speech dictation requires Microphone permission in a modern HTTPS browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType =
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) =>
          window.MediaRecorder.isTypeSupported?.(m)
        ) || '';

      const recorder = mimeType
        ? new window.MediaRecorder(stream, { mimeType })
        : new window.MediaRecorder(stream);

      chunksRef.current = [];
      modeRef.current = 'media';
      mediaFinishActionRef.current = 'transcribe';
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        const finishAction = mediaFinishActionRef.current;
        const rawMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
        const blobs = [...chunksRef.current];
        cleanupAll();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (finishAction !== 'transcribe') return;

        const audioBlob = new Blob(blobs, { type: rawMime });
        if (!audioBlob || audioBlob.size === 0) {
          onErrorRef.current?.('No speech was captured. Please speak clearly and tap Done.');
          return;
        }

        setIsTranscribing(true);
        try {
          const dataBase64 = await readBlobAsDataUrl(audioBlob);
          const res = await apiRequest('/ai/transcribe', {
            method: 'POST',
            body: { mimeType: rawMime, dataBase64 },
          });
          const text = String(res?.data?.text || res?.text || '').trim();
          if (!text) {
            onErrorRef.current?.('Could not recognize clear speech. Please try speaking again.');
            return;
          }
          onTranscriptRef.current?.(text);
        } catch (err) {
          onErrorRef.current?.(
            err?.message ||
              'Live speech transcription server is not enabled yet. Use Chrome/Edge dictation or enable /api/ai/transcribe on backend.'
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      startTimer();
    } catch (err) {
      cleanupAll();
      setIsRecording(false);
      setRecordingSeconds(0);
      const isDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      onErrorRef.current?.(
        isDenied
          ? 'Please allow Microphone access in browser settings to dictate your problem.'
          : err?.message || 'Could not start speech dictation.'
      );
    }
  }, [cleanupAll, startTimer]);

  const stopRecording = useCallback(() => {
    if (modeRef.current === 'speech' && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsRecording(false);
      setRecordingSeconds(0);
      return;
    }

    if (modeRef.current === 'media' && mediaRecorderRef.current?.state !== 'inactive') {
      mediaFinishActionRef.current = 'transcribe';
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupAll();
        setIsRecording(false);
        setRecordingSeconds(0);
      }
      return;
    }

    cleanupAll();
    setIsRecording(false);
    setRecordingSeconds(0);
  }, [cleanupAll]);

  const cancelRecording = useCallback(() => {
    if (modeRef.current === 'speech' && recognitionRef.current) {
      try {
        recognitionRef.current.abort?.();
        recognitionRef.current.stop?.();
      } catch {
        // Ignore abort failure
      }
      if (onLiveValueRef.current) {
        onLiveValueRef.current(baseTextRef.current);
      }
    }
    if (modeRef.current === 'media' && mediaRecorderRef.current?.state !== 'inactive') {
      mediaFinishActionRef.current = 'cancel';
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop failure
      }
    } else {
      cleanupAll();
    }
    setIsRecording(false);
    setRecordingSeconds(0);
  }, [cleanupAll]);

  const toggleRecording = useCallback(() => {
    if (isTranscribing) return;
    if (isRecording) {
      stopRecording();
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;

        baseTextRef.current = String(getCurrentValueRef.current?.() || '').trim();
        finalChunkRef.current = '';
        modeRef.current = 'speech';

        recognition.onresult = (event) => {
          let finalized = '';
          let interim = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const phrase = String(event.results[i]?.[0]?.transcript || '').trim();
            if (!phrase) continue;
            if (event.results[i].isFinal) {
              finalized = finalized ? `${finalized} ${phrase}` : phrase;
            } else {
              interim = interim ? `${interim} ${phrase}` : phrase;
            }
          }
          finalChunkRef.current = finalized;
          const spoken = [finalized, interim].filter(Boolean).join(' ').trim();
          if (onLiveValueRef.current) {
            const combined = [baseTextRef.current, spoken].filter(Boolean).join(' ').trim();
            onLiveValueRef.current(combined);
          } else if (finalized) {
            onTranscriptRef.current?.(finalized);
          }
        };

        recognition.onerror = (ev) => {
          const errCode = ev?.error || '';
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          recognitionRef.current = null;
          setIsRecording(false);
          setRecordingSeconds(0);

          if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
            onErrorRef.current?.(
              'Microphone permission was denied. Allow mic access in browser settings to dictate.'
            );
            return;
          }
          if (errCode === 'network' || errCode === 'audio-capture') {
            startMediaFallback();
          }
        };

        recognition.onend = () => {
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          if (!onLiveValueRef.current && finalChunkRef.current) {
            onTranscriptRef.current?.(finalChunkRef.current);
          }
          recognitionRef.current = null;
          modeRef.current = 'idle';
          setIsRecording(false);
          setRecordingSeconds(0);
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
        startTimer();
        return;
      } catch {
        cleanupAll();
        setIsRecording(false);
      }
    }

    startMediaFallback();
  }, [cleanupAll, isRecording, isTranscribing, startMediaFallback, startTimer, stopRecording]);

  return {
    isRecording,
    isTranscribing,
    recordingSeconds,
    toggleRecording,
    stopRecording,
    cancelRecording,
  };
}
