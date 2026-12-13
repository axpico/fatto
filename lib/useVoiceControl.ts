import { useEffect, useRef, useState } from "react";
import { matchVoiceCommand } from "@/lib/voiceCommands";

const NOT_UNDERSTOOD_MS = 2000;

export const VOICE_COMMANDS_HELP: { phrase: string; description: string }[] = [
  { phrase: '"Avanti" / "Prossimo"', description: "Passaggio successivo" },
  { phrase: '"Indietro" / "Precedente"', description: "Passaggio precedente" },
  { phrase: '"Passaggio [numero]"', description: "Vai a un passaggio specifico" },
  { phrase: '"Ripeti"', description: "Rileggi il passaggio corrente" },
  { phrase: '"Avvia timer"', description: "Avvia il timer del passaggio" },
  { phrase: '"Pausa"', description: "Metti in pausa o riprendi il timer" },
  { phrase: '"Annulla timer" / "Ferma timer"', description: "Annulla il timer" },
  { phrase: '"Quanto manca"', description: "Tempo rimasto sul timer" },
];

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// ponytail: nessun polyfill, il bottone microfono/la voce di risposta compaiono solo se il browser
// supporta le API native (SpeechRecognition / SpeechSynthesis)
export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "it-IT";
  window.speechSynthesis.speak(utterance);
}

export function useVoiceControl(actions: {
  next: () => void;
  prev: () => void;
  startTimer: () => void;
  pauseTimer: () => void;
  cancelTimer: () => void;
  repeat: () => void;
  jump: (step: number) => void;
  timeLeft: () => void;
}, onUnavailable: () => void) {
  const [supported] = useState(() => getSpeechRecognitionCtor() !== null);
  const [listening, setListening] = useState(false);
  const [notUnderstood, setNotUnderstood] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // the user's intent, separate from the engine state: Chrome ends continuous recognition on its
  // own after a stretch of silence, and we restart it as long as the user hasn't turned it off
  const wantListeningRef = useRef(false);
  const notUnderstoodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionsRef = useRef(actions);
  const onUnavailableRef = useRef(onUnavailable);

  useEffect(() => {
    actionsRef.current = actions;
    onUnavailableRef.current = onUnavailable;
  });

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      recognitionRef.current?.stop();
      if (notUnderstoodTimerRef.current) clearTimeout(notUnderstoodTimerRef.current);
    };
  }, []);

  function flagNotUnderstood() {
    setNotUnderstood(true);
    if (notUnderstoodTimerRef.current) clearTimeout(notUnderstoodTimerRef.current);
    notUnderstoodTimerRef.current = setTimeout(() => setNotUnderstood(false), NOT_UNDERSTOOD_MS);
  }

  function toggle() {
    if (listening) {
      wantListeningRef.current = false;
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "it-IT";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const results = event.results;
      const transcript = results[results.length - 1][0].transcript;
      const command = matchVoiceCommand(transcript);
      if (!command) {
        flagNotUnderstood();
        return;
      }
      setNotUnderstood(false);
      switch (command.type) {
        case "next":
          actionsRef.current.next();
          break;
        case "prev":
          actionsRef.current.prev();
          break;
        case "timer":
          actionsRef.current.startTimer();
          break;
        case "pauseTimer":
          actionsRef.current.pauseTimer();
          break;
        case "cancelTimer":
          actionsRef.current.cancelTimer();
          break;
        case "repeat":
          actionsRef.current.repeat();
          break;
        case "jump":
          actionsRef.current.jump(command.step);
          break;
        case "timeLeft":
          actionsRef.current.timeLeft();
          break;
      }
    };
    recognition.onerror = (event) => {
      // permission denied / no mic: stop, or onend would restart (and fail) in a loop
      if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
        wantListeningRef.current = false;
        onUnavailableRef.current();
      }
    };
    recognition.onend = () => {
      if (!wantListeningRef.current) {
        setListening(false);
        return;
      }
      try {
        recognition.start();
      } catch {
        wantListeningRef.current = false;
        setListening(false);
      }
    };
    wantListeningRef.current = true;
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
  }

  return { supported, listening, notUnderstood, toggle };
}
