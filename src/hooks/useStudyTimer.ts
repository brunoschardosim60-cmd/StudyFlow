import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StudySession, Subject } from "@/lib/studyData";
import { FOCUS_SOUNDS, FocusSoundType } from "@/lib/focusSounds";
import { loadJsonStorage } from "@/lib/storage";

interface UseStudyTimerParams {
  onSessionEnd: (session: StudySession) => void;
  activeTopicId?: string | null;
  activeSubject?: Subject | null;
}

const TIMER_STORAGE_KEY = "studyflow.timer.v1";
const FOCUS_STORAGE_KEY = "studyflow.focus.v1";

export function useStudyTimer({
  onSessionEnd,
  activeTopicId,
  activeSubject,
}: UseStudyTimerParams) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isFocusModeOpen, setIsFocusModeOpen] = useState(false);
  const [selectedSound, setSelectedSound] = useState<FocusSoundType>("none");
  const [volume, setVolume] = useState(0.35);
  const [hasSoundInteraction, setHasSoundInteraction] = useState(false);

  const startRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const elapsedRef = useRef(0);

  const persistTimerState = useCallback((nextRunning: boolean, nextElapsed: number) => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(
        TIMER_STORAGE_KEY,
        JSON.stringify({
          running: nextRunning,
          elapsed: nextElapsed,
          savedAt: Date.now(),
        }),
      );
    } catch {
      // ignora falhas de persistencia local sem derrubar o app
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    audioRef.current = new Audio(FOCUS_SOUNDS.rain);
    audioRef.current.loop = true;
    audioRef.current.preload = "none";

    try {
      const savedTimer = loadJsonStorage<{
        running: boolean;
        elapsed: number;
        savedAt: number;
      }>(TIMER_STORAGE_KEY);
      if (savedTimer) {
        if (savedTimer.running) {
          const recoveredElapsed = savedTimer.elapsed + Math.max(0, Date.now() - savedTimer.savedAt);
          setElapsed(recoveredElapsed);
          setRunning(true);
        } else {
          setElapsed(savedTimer.elapsed || 0);
        }
      } else {
        window.localStorage.removeItem(TIMER_STORAGE_KEY);
      }

      const savedFocus = loadJsonStorage<{
        selectedSound?: FocusSoundType;
        volume?: number;
      }>(FOCUS_STORAGE_KEY);
      if (savedFocus) {
        setVolume(typeof savedFocus.volume === "number" ? savedFocus.volume : 0.35);
        if (savedFocus.selectedSound && (savedFocus.selectedSound === "none" || savedFocus.selectedSound in FOCUS_SOUNDS)) {
          setSelectedSound(savedFocus.selectedSound);
        }
      }
    } catch {
      // fallback para estado padrao quando storage estiver invalido
    }

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    startRef.current = Date.now() - elapsed;

    intervalRef.current = window.setInterval(() => {
      setElapsed(Date.now() - (startRef.current ?? Date.now()));
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running, elapsed]);

  useEffect(() => {
    if (!isFocusModeOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFocusModeOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFocusModeOpen]);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    persistTimerState(running, elapsedRef.current);
  }, [running, persistTimerState]);

  useEffect(() => {
    if (!running) {
      persistTimerState(false, elapsed);
    }
  }, [elapsed, persistTimerState, running]);

  useEffect(() => {
    if (!running) return;

    const persistInterval = window.setInterval(() => {
      persistTimerState(true, Date.now() - (startRef.current ?? Date.now()));
    }, 15000);

    return () => window.clearInterval(persistInterval);
  }, [running, persistTimerState]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const persistCurrentState = () => {
      persistTimerState(running, running ? Date.now() - (startRef.current ?? Date.now()) : elapsed);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistCurrentState();
      }
    };

    window.addEventListener("beforeunload", persistCurrentState);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", persistCurrentState);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [elapsed, persistTimerState, running]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    window.localStorage.setItem(
      FOCUS_STORAGE_KEY,
      JSON.stringify({
        selectedSound,
        volume,
      })
    );
  }, [selectedSound, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !hasSoundInteraction || selectedSound === "none") return;

    const nextSrc = FOCUS_SOUNDS[selectedSound];
    if (audio.src !== nextSrc) {
      audio.src = nextSrc;
      audio.load();
    }

    audio
      .play()
      .then(() => {
        if (!running) {
          window.setTimeout(() => {
            audio.pause();
            audio.currentTime = 0;
          }, 700);
        }
      })
      .catch((error) =>
        console.debug("Som ambiente bloqueado ate interacao do usuario:", error)
      );
  }, [selectedSound, hasSoundInteraction, running]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const shouldPlay = running && selectedSound !== "none";

    if (!shouldPlay) {
      audio.pause();
      return;
    }

    const nextSrc = FOCUS_SOUNDS[selectedSound];
    if (audio.src !== nextSrc) {
      audio.src = nextSrc;
      audio.load();
    }

    audio.play().catch((error) =>
      console.debug("Som ambiente bloqueado ate interacao do usuario:", error)
    );
  }, [running, selectedSound, hasSoundInteraction]);

  const handleSetSelectedSound = useCallback((sound: FocusSoundType) => {
    setHasSoundInteraction(true);
    setSelectedSound(sound);
  }, []);

  const start = useCallback(() => {
    setRunning(true);
    setIsFocusModeOpen(true);
  }, []);

  const pause = useCallback(() => {
    setRunning(false);
  }, []);

  const resume = useCallback(() => {
    setRunning(true);
  }, []);

  const stop = useCallback(() => {
    setRunning(false);

    if (elapsed > 1000) {
      const session: StudySession = {
        id: crypto.randomUUID(),
        start: new Date(Date.now() - elapsed).toISOString(),
        end: new Date().toISOString(),
        durationMs: elapsed,
        topicId: activeTopicId ?? null,
        subject: activeSubject ?? null,
      };

      onSessionEnd(session);
    }

    setElapsed(0);
    startRef.current = null;
    setIsFocusModeOpen(false);

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TIMER_STORAGE_KEY);
    }
  }, [elapsed, onSessionEnd, activeTopicId, activeSubject]);

  const reset = useCallback(() => {
    setRunning(false);
    setElapsed(0);
    startRef.current = null;
    setIsFocusModeOpen(false);

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TIMER_STORAGE_KEY);
    }
  }, []);

  const openFocusMode = useCallback(() => {
    setIsFocusModeOpen(true);
  }, []);

  const closeFocusMode = useCallback(() => {
    setIsFocusModeOpen(false);
  }, []);

  const formattedTime = useMemo(() => {
    const totalSec = Math.floor(elapsed / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;

    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [elapsed]);

  return {
    running,
    elapsed,
    formattedTime,
    isFocusModeOpen,
    start,
    pause,
    resume,
    stop,
    reset,
    openFocusMode,
    closeFocusMode,
    selectedSound,
    setSelectedSound: handleSetSelectedSound,
    volume,
    setVolume,
  };
}
