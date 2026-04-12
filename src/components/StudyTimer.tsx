import { Play, Pause, Square, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StudyTimerProps {
  running: boolean;
  formattedTime: string;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReset: () => void;
  activeTopicName?: string;
}
export function StudyTimer({
  running,
  formattedTime,
  onStart,
  onPause,
  onResume,
  onStop,
  onReset,
  activeTopicName,
}: StudyTimerProps) {
  const isInitial = formattedTime === "00:00:00";

  return (
    <div className="glass-card rounded-xl p-4 flex items-center gap-4">
      <Timer className="w-5 h-5 text-primary" />
      <div>
        <span className="font-mono text-2xl font-bold tabular-nums tracking-wider block">
          {formattedTime}
        </span>
        {activeTopicName && (
          <span className="text-xs text-muted-foreground">Foco: {activeTopicName}</span>
        )}
      </div>
      <div className="flex gap-2 ml-auto flex-wrap justify-end">
        {!running && isInitial ? (
          <Button size="sm" onClick={onStart} className="gap-1.5">
            <Play className="w-3.5 h-3.5" /> Começar estudo
          </Button>
        ) : running ? (
          <Button size="sm" variant="outline" onClick={onPause} className="gap-1.5">
            <Pause className="w-3.5 h-3.5" /> Pausar
          </Button>
        ) : (
          <Button size="sm" onClick={onResume} className="gap-1.5">
            <Play className="w-3.5 h-3.5" /> Continuar
          </Button>
        )}

        {!isInitial && (
          <>
            <Button size="sm" variant="outline" onClick={onReset} className="gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> Zerar
            </Button>
            <Button size="sm" variant="destructive" onClick={onStop} className="gap-1.5">
              <Square className="w-3.5 h-3.5" /> Parar
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
