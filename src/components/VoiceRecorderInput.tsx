import { Loader2, Mic, Square } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import type { SubjectName } from '../types';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface VoiceRecorderInputProps {
  value: string;
  onChange: (text: string) => void;
  subject: SubjectName;
  disabled?: boolean;
  isOnline: boolean;
}

export const VoiceRecorderInput: React.FC<VoiceRecorderInputProps> = ({
  value,
  onChange,
  subject,
  disabled = false,
  isOnline,
}) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'transcribing'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modeUsed, setModeUsed] = useState<'speech' | 'gemini-audio' | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup error
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore cleanup error
        }
      }
    };
  }, []);

  const stopAllRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
  };

  const startMediaRecorder = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        'Le micro n’est pas accessible sur ce navigateur. Tu peux écrire ta réponse ci-dessous.'
      );
      setStatus('idle');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;
      setModeUsed('gemini-audio');
      setStatus('listening');
      setErrorMsg(null);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (blob.size < 400) {
          setStatus('idle');
          setErrorMsg('Audio trop court. Maintiens ou parle un peu plus longtemps.');
          return;
        }

        if (!isOnline) {
          setStatus('idle');
          setErrorMsg('Mode hors-ligne : la transcription IA demande Internet. Tape ta réponse ci-dessous.');
          return;
        }

        setStatus('transcribing');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const parts = result.split(',');
              resolve(parts[1] || '');
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const response = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              subject,
            }),
          });

          const data = (await response.json()) as { transcript?: string; error?: string };
          if (!response.ok) {
            throw new Error(data.error || 'Erreur de transcription');
          }
          if (data.transcript) {
            onChange(data.transcript);
          } else {
            setErrorMsg('Je n’ai pas bien entendu. Réessaie ou écris ta réponse.');
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Impossible de transcrire l’audio. Écris ta réponse ci-dessous.'
          );
        } finally {
          setStatus('idle');
        }
      };

      recorder.start();
    } catch {
      setStatus('idle');
      setErrorMsg('Autorise le micro dans ton navigateur ou écris ta réponse ci-dessous.');
    }
  };

  const handleToggleMic = () => {
    if (disabled || status === 'transcribing') return;

    if (status === 'listening') {
      stopAllRecording();
      if (modeUsed === 'speech') {
        setStatus('idle');
      }
      return;
    }

    setErrorMsg(null);

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstanceLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike })
        .webkitSpeechRecognition;

    // Prefer MediaRecorder + Gemini transcription when online if browser SpeechRecognition fails,
    // or use native SpeechRecognition first for instant speed on Android Chrome.
    if (SpeechRec) {
      try {
        const recognition = new SpeechRec();
        recognition.lang = subject === 'Anglais' ? 'en-US' : 'fr-FR';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognitionRef.current = recognition;
        setModeUsed('speech');
        setStatus('listening');

        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          if (transcript) {
            onChange(transcript);
          }
          setStatus('idle');
        };

        recognition.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            setStatus('idle');
            setErrorMsg('Accès au micro refusé. Vérifie les permissions ou tape ta réponse.');
          } else if (isOnline && typeof navigator.mediaDevices?.getUserMedia === 'function') {
            // Fallback seamlessly to MediaRecorder + Gemini 3.5 Transcribe
            void startMediaRecorder();
          } else {
            setStatus('idle');
            setErrorMsg('Dictée vocale indisponible. Tu peux taper ta réponse ci-dessous.');
          }
        };

        recognition.onend = () => {
          setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
        };

        recognition.start();
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    void startMediaRecorder();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
        <button
          type="button"
          onClick={handleToggleMic}
          disabled={disabled || status === 'transcribing'}
          aria-label={status === 'listening' ? 'Arrêter l’enregistrement' : 'Parler dans le micro'}
          className={`flex h-16 w-16 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            status === 'listening'
              ? 'bg-red-600 text-white shadow-md'
              : status === 'transcribing'
                ? 'bg-amber-500 text-white'
                : 'bg-blue-600 text-white shadow-md hover:bg-blue-700'
          } disabled:opacity-50`}
        >
          {status === 'transcribing' ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : status === 'listening' ? (
            <Square className="h-6 w-6 fill-current" />
          ) : (
            <Mic className="h-7 w-7" />
          )}
        </button>

        <p className="mt-3 text-sm font-semibold text-slate-900">
          {status === 'listening'
            ? 'Je t’écoute… Appuie pour arrêter'
            : status === 'transcribing'
              ? 'Transcription de ta voix…'
              : 'Appuie sur le micro et dis ta réponse'}
        </p>

        {modeUsed === 'gemini-audio' && status === 'listening' && (
          <p className="mt-1 text-xs text-slate-600">
            Enregistrement audio actif (compatible Huawei Android)
          </p>
        )}

        {errorMsg && (
          <p className="mt-2 text-xs font-medium text-amber-700">{errorMsg}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="voice-transcript-input"
          className="block text-xs font-medium text-slate-600 mb-1.5"
        >
          Ce qui a été compris (tu peux corriger au clavier si besoin) :
        </label>
        <input
          id="voice-transcript-input"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="Ta réponse orale apparaîtra ici..."
          className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />
      </div>
    </div>
  );
};
