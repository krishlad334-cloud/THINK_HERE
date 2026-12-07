import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reusable browser Speech-to-Text hook for composers and thought forms.
 */
export function useSpeechToText({ onTranscript, fallbackSample = '' } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    };
  }, []);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const toggleRecording = useCallback(() => {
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
        recognition.interimResults = false;
        recognition.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript || '';
          if (text) onTranscriptRef.current?.(text);
          setIsRecording(false);
        };
        recognition.onerror = () => setIsRecording(false);
        recognition.onend = () => setIsRecording(false);
        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
        return;
      } catch {
        setIsRecording(false);
      }
    }

    if (fallbackSample) {
      setIsRecording(true);
      fallbackTimerRef.current = setTimeout(() => {
        onTranscriptRef.current?.(fallbackSample);
        setIsRecording(false);
      }, 1500);
    }
  }, [fallbackSample, isRecording, stopRecording]);

  return { isRecording, toggleRecording, stopRecording };
}
