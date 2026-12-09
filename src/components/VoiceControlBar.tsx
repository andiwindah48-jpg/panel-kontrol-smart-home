import { useEffect, useRef, useState } from 'react';
import { HelpCircle, Mic, MicOff, Volume2 } from 'lucide-react';
import { parseVoiceCommand, type ParsedVoiceAction } from '../utils/voiceCommandParser';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface VoiceControlBarProps {
  onExecuteAction: (action: ParsedVoiceAction) => void;
}

export function VoiceControlBar({ onExecuteAction }: VoiceControlBarProps) {
  const [supported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState<string>('');
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const executeRef = useRef(onExecuteAction);
  executeRef.current = onExecuteAction;

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors on unmount
      }
    };
  }, []);

  const stopListening = () => {
    shouldListenRef.current = false;
    setIsListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFeedback({
        text: 'Browser tidak mendukung Web Speech API. Gunakan Chrome atau Edge.',
        ok: false,
      });
      return;
    }

    setFeedback(null);
    setTranscript('');
    shouldListenRef.current = true;

    const recognition = new Ctor();
    recognition.lang = 'id-ID';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimText = '';
      let finalText = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const phrase = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalText += phrase + ' ';
        } else {
          interimText += phrase + ' ';
        }
      }

      const display = (finalText || interimText).trim();
      if (display) {
        setTranscript(display);
      }

      if (finalText.trim()) {
        const parsed = parseVoiceCommand(finalText);
        if (parsed) {
          executeRef.current(parsed);
          setFeedback({ text: parsed.label, ok: true });
        } else {
          setFeedback({
            text: `Perintah tidak dikenali: "${finalText.trim()}"`,
            ok: false,
          });
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldListenRef.current = false;
        setIsListening(false);
        setFeedback({
          text: 'Izin mikrofon ditolak. Aktifkan akses mikrofon pada browser.',
          ok: false,
        });
      } else if (event.error === 'no-speech') {
        // Silent timeout; onend will restart if continuous listening is still desired
      } else if (event.error !== 'aborted') {
        setFeedback({
          text: `Gangguan pengenalan suara (${event.error}).`,
          ok: false,
        });
      }
    };

    recognition.onend = () => {
      if (shouldListenRef.current) {
        try {
          recognition.start();
        } catch {
          shouldListenRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      shouldListenRef.current = false;
      setIsListening(false);
      setFeedback({
        text: 'Gagal memulai mikrofon. Coba klik lagi.',
        ok: false,
      });
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <section
      aria-label="Kontrol Suara"
      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            disabled={!supported}
            onClick={toggleListening}
            aria-pressed={isListening}
            className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              isListening
                ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
                : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Berhenti Mendengarkan</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kontrol Suara</span>
              </>
            )}
          </button>

          <div className="min-w-0 text-xs">
            {!supported ? (
              <span className="text-amber-700">
                Browser ini tidak mendukung Web Speech API (gunakan Chrome/Edge).
              </span>
            ) : transcript ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="italic truncate max-w-[220px] sm:max-w-xs">
                    &ldquo;{transcript}&rdquo;
                  </span>
                </span>
                {feedback && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        feedback.ok ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {feedback.text}
                    </span>
                  </>
                )}
              </div>
            ) : feedback ? (
              <span className={feedback.ok ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                {feedback.text}
              </span>
            ) : (
              <span className="text-slate-500">
                {isListening
                  ? 'Silakan ucapkan perintah, misal: "Nyalakan lampu 1" atau "Matikan AC"...'
                  : 'Aktifkan mikrofon untuk mengendalikan lampu, AC, suhu, atau tab 3D.'}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setHelpOpen((prev) => !prev)}
          aria-expanded={helpOpen}
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Daftar Perintah</span>
        </button>
      </div>

      {helpOpen && (
        <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-800">Lampu 1 &amp; 2:</span>{' '}
            &ldquo;Nyalakan lampu 1&rdquo;, &ldquo;Matikan lampu 2&rdquo;, &ldquo;Matikan semua lampu&rdquo;
          </div>
          <div>
            <span className="font-semibold text-slate-800">AC &amp; Swing:</span>{' '}
            &ldquo;Nyalakan AC&rdquo;, &ldquo;Matikan AC&rdquo;, &ldquo;Matikan swing&rdquo;
          </div>
          <div>
            <span className="font-semibold text-slate-800">Suhu &amp; Tab:</span>{' '}
            &ldquo;Atur suhu 25&rdquo;, &ldquo;Buka 3D&rdquo;, &ldquo;Panel kontrol&rdquo;
          </div>
        </div>
      )}
    </section>
  );
}
