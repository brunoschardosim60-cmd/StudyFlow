import { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";

export interface Stroke {
  points: { x: number; y: number }[];
  color: string;
  width: number;
  tool: "pen" | "eraser";
}

export interface MathSuggestion {
  id: string;
  x: number;
  y: number;
  text: string;
  accepted: boolean;
  fontSize?: number;
  createdAt?: number;
  expiresAt?: number;
  isError?: boolean;
}

export interface StrokeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const AUTO_SOLVE_DEBOUNCE_MS = 2000;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const getStrokeBounds = (stroke: Stroke): StrokeBounds | null => {
  if (!stroke.points.length) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of stroke.points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const padding = stroke.width / 2;
  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.max(0, maxX - minX + stroke.width),
    height: Math.max(0, maxY - minY + stroke.width),
  };
};

export const getStrokesBounds = (strokes: Stroke[]): StrokeBounds | null => {
  if (!strokes.length) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let hasBounds = false;

  for (const stroke of strokes) {
    const bounds = getStrokeBounds(stroke);
    if (!bounds) continue;
    hasBounds = true;
    minX = Math.min(minX, bounds.x);
    minY = Math.min(minY, bounds.y);
    maxX = Math.max(maxX, bounds.x + bounds.width);
    maxY = Math.max(maxY, bounds.y + bounds.height);
  }

  if (!hasBounds) return null;

  return {
    x: minX,
    y: minY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
};

export interface DrawingCanvasRef {
  getImageData: () => string | null;
  clearCanvas: () => void;
  getStrokeBounds: () => StrokeBounds | null;
  getCanvasSize: () => { width: number; height: number } | null;
}

interface DrawingCanvasProps {
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  mathSuggestions: MathSuggestion[];
  active: boolean;
  penColor: string;
  penWidth: number;
  tool: "pen" | "eraser";
  onAutoSolve?: (strokes: Stroke[]) => void;
}

export const DrawingCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>(
  ({ strokes, onStrokesChange, mathSuggestions, active, penColor, penWidth, tool, onAutoSolve }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const onAutoSolveRef = useRef(onAutoSolve);
    const [isDrawing, setIsDrawing] = useState(false);
    const currentStroke = useRef<Stroke | null>(null);

    useEffect(() => {
      onAutoSolveRef.current = onAutoSolve;
    }, [onAutoSolve]);

    useImperativeHandle(ref, () => ({
      getImageData: () => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        // Create a temp canvas with white background so AI can see the strokes
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext("2d");
        if (!tempCtx) return null;
        tempCtx.fillStyle = "#FFFFFF";
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.drawImage(canvas, 0, 0);
        return tempCanvas.toDataURL("image/png");
      },
      clearCanvas: () => {
        onStrokesChange([]);
      },
      getStrokeBounds: () => getStrokesBounds(strokes),
      getCanvasSize: () => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      },
    }));

    const redraw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const allStrokes = currentStroke.current
        ? [...strokes, currentStroke.current]
        : strokes;

      for (const stroke of allStrokes) {
        if (stroke.points.length < 2) continue;
        ctx.beginPath();
        ctx.strokeStyle = stroke.tool === "eraser" ? "rgba(0,0,0,1)" : stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalCompositeOperation =
          stroke.tool === "eraser" ? "destination-out" : "source-over";

        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";

      // Draw math suggestions
      const now = Date.now();
      for (const suggestion of mathSuggestions) {
        if (suggestion.accepted) continue;
        const createdAt = suggestion.createdAt ?? now;
        const expiresAt = suggestion.expiresAt ?? createdAt + 10_000;
        if (expiresAt <= now) continue;

        const fadeProgress = clamp((expiresAt - now) / (expiresAt - createdAt), 0, 1);
        const alpha = 0.2 + fadeProgress * 0.55;
        const fontSize = clamp(suggestion.fontSize ?? 20, 14, 42);

        ctx.save();
        ctx.font = `${fontSize}px 'Inter', sans-serif`;
        ctx.fillStyle = suggestion.isError
          ? `rgba(239, 68, 68, ${alpha})`
          : `rgba(59, 130, 246, ${alpha})`;
        ctx.fillText(suggestion.text, suggestion.x, suggestion.y);
        ctx.restore();
      }
    }, [strokes, mathSuggestions]);

    // Resize observer
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (!parent) return;

      const resize = () => {
        const rect = parent.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.scale(dpr, dpr);
        redraw();
      };

      const obs = new ResizeObserver(resize);
      obs.observe(parent);
      resize();
      return () => obs.disconnect();
    }, [redraw]);

    useEffect(() => {
      redraw();
    }, [redraw]);

    useEffect(() => {
      if (!onAutoSolveRef.current || !strokes.length) return;

      const timer = window.setTimeout(() => {
        onAutoSolveRef.current?.(strokes);
      }, AUTO_SOLVE_DEBOUNCE_MS);

      return () => window.clearTimeout(timer);
    }, [strokes]);

    const getPos = (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      if ("touches" in e) {
        const touch = e.touches[0] || e.changedTouches[0];
        return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
      }
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
      if (!active) return;
      e.preventDefault();
      const pos = getPos(e);
      currentStroke.current = {
        points: [pos],
        color: penColor,
        width: penWidth,
        tool,
      };
      setIsDrawing(true);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing || !currentStroke.current || !active) return;
      e.preventDefault();
      const pos = getPos(e);
      currentStroke.current.points.push(pos);
      redraw();
    };

    const endDraw = () => {
      if (!isDrawing || !currentStroke.current) return;
      if (currentStroke.current.points.length >= 2) {
        onStrokesChange([...strokes, currentStroke.current]);
      }
      currentStroke.current = null;
      setIsDrawing(false);
    };

    return (
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 ${active ? "cursor-crosshair z-20" : "pointer-events-none z-10"}`}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={endDraw}
        onMouseLeave={endDraw}
        onTouchStart={startDraw}
        onTouchMove={draw}
        onTouchEnd={endDraw}
        style={{ touchAction: active ? "none" : "auto" }}
      />
    );
  }
);

DrawingCanvas.displayName = "DrawingCanvas";
