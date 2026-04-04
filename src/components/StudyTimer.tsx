import { useState, useEffect, useRef } from "react";
import { Play, Pause, Square, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudySession } from "@/lib/studyData";

interface StudyTimerProps {
  activeTopicId?: string;
  activeSubject?: string;
  onSessionEnd: (session: StudySession) => void;
}

export function StudyTimer({ activeTopicId, activeSubject, onSessionEnd }: StudyTimerProps) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      startRef.current = Date.now() - elapsed;
      intervalRef.current = setInterval(() => {
        setElapsed(Date.now() - (startRef.current || Date.now()));
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  const formatTime = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleStop = () => {
    setRunning(false);
    if (elapsed > 1000) {
      const session: StudySession = {
        id: crypto.randomUUID(),
        topicId: activeTopicId ?? null,
        subject: activeSubject ?? null,
        start: new Date(Date.now() - elapsed).toISOString(),
        end: new Date().toISOString(),
        durationMs: elapsed,
      };
      onSessionEnd(session);
    }
    setElapsed(0);
    startRef.current = null;
  };

  return (
    <div className="glass-card rounded-xl p-4 flex items-center gap-4">
      <Timer className="w-5 h-5 text-primary" />
      <div>
        <span className="font-mono text-2xl font-bold tabular-nums tracking-wider block">
          {formatTime(elapsed)}
        </span>
        {activeSubject && (
          <span className="text-xs text-muted-foreground">Foco: {activeSubject}</span>
        )}
      </div>
      <div className="flex gap-2 ml-auto">
        {!running ? (
          <Button size="sm" onClick={() => setRunning(true)} className="gap-1.5">
            <Play className="w-3.5 h-3.5" /> Iniciar
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setRunning(false)} className="gap-1.5">
            <Pause className="w-3.5 h-3.5" /> Pausar
          </Button>
        )}
        {(running || elapsed > 0) && (
          <Button size="sm" variant="destructive" onClick={handleStop} className="gap-1.5">
            <Square className="w-3.5 h-3.5" /> Parar
          </Button>
        )}
      </div>
    </div>
  );
}
