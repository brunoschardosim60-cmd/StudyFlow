import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";

interface FocusMiniPlayerProps {
  visible: boolean;
  formattedTime: string;
  topicName?: string;
  running: boolean;
  onOpen: () => void;
}

export function FocusMiniPlayer({
  visible,
  formattedTime,
  topicName,
  running,
  onOpen,
}: FocusMiniPlayerProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const initializedRef = useRef(false);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 16, y: 16 });
  const [position, setPosition] = useState({ x: 16, y: 16 });
  const [isDragging, setIsDragging] = useState(false);

  const clampPosition = (nextX: number, nextY: number) => {
    const width = buttonRef.current?.offsetWidth ?? 240;
    const height = buttonRef.current?.offsetHeight ?? 56;
    const maxX = Math.max(16, window.innerWidth - width - 16);
    const maxY = Math.max(16, window.innerHeight - height - 16);

    return {
      x: Math.min(Math.max(16, nextX), maxX),
      y: Math.min(Math.max(16, nextY), maxY),
    };
  };

  useEffect(() => {
    if (!visible || initializedRef.current) return;

    const width = buttonRef.current?.offsetWidth ?? 240;
    const height = buttonRef.current?.offsetHeight ?? 56;
    setPosition({
      x: Math.max(16, window.innerWidth - width - 16),
      y: Math.max(16, window.innerHeight - height - 16),
    });
    initializedRef.current = true;
  }, [visible]);

  useEffect(() => {
    const onResize = () => {
      setPosition((prev) => clampPosition(prev.x, prev.y));
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;

    pointerIdRef.current = event.pointerId;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    dragStartRef.current = position;
    draggingRef.current = false;
    setIsDragging(false);
    buttonRef.current?.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;

    const offsetX = event.clientX - pointerStartRef.current.x;
    const offsetY = event.clientY - pointerStartRef.current.y;
    const movement = Math.hypot(offsetX, offsetY);

    if (movement > 4) {
      draggingRef.current = true;
      setIsDragging(true);
    }

    const next = clampPosition(dragStartRef.current.x + offsetX, dragStartRef.current.y + offsetY);
    setPosition(next);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (pointerIdRef.current !== event.pointerId) return;

    const wasDragging = draggingRef.current;
    pointerIdRef.current = null;
    draggingRef.current = false;
    setIsDragging(false);

    if (buttonRef.current?.hasPointerCapture(event.pointerId)) {
      buttonRef.current.releasePointerCapture(event.pointerId);
    }

    if (!wasDragging) {
      onOpen();
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ left: position.x, top: position.y }}
      className={`fixed z-50 min-w-[240px] rounded-2xl border border-white/10 bg-card/90 px-4 py-3 text-left shadow-xl backdrop-blur-md touch-none ${
        isDragging ? "scale-[1.02] cursor-grabbing" : "cursor-grab"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-2">
          <Timer className="h-4 w-4" />
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{running ? "Focus ativo" : "Sessao pausada"}</p>
          <p className="text-lg font-semibold tabular-nums">{formattedTime}</p>
          {topicName ? <p className="truncate text-sm text-muted-foreground">{topicName}</p> : null}
        </div>
      </div>
    </button>
  );
}
