import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface Stroke {
  points: { x: number; y: number }[];
  color: string;
  width: number;
  tool: "pen" | "marker" | "eraser";
}

export interface StrokeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const IMAGE_EXPORT_PADDING = 28;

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

  return {
    x: minX - stroke.width / 2,
    y: minY - stroke.width / 2,
    width: Math.max(0, maxX - minX + stroke.width),
    height: Math.max(0, maxY - minY + stroke.width),
  };
};

export const getStrokesBounds = (strokes: Stroke[]): StrokeBounds | null => {
  if (!strokes.length) return null;

  const validBounds = strokes.map(getStrokeBounds).filter((bounds): bounds is StrokeBounds => Boolean(bounds));
  if (!validBounds.length) return null;

  const minX = Math.min(...validBounds.map((bounds) => bounds.x));
  const minY = Math.min(...validBounds.map((bounds) => bounds.y));
  const maxX = Math.max(...validBounds.map((bounds) => bounds.x + bounds.width));
  const maxY = Math.max(...validBounds.map((bounds) => bounds.y + bounds.height));

  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

export interface DrawingCanvasRef {
  getImageData: (bounds?: StrokeBounds | null) => string | null;
  clearCanvas: () => void;
  getStrokeBounds: () => StrokeBounds | null;
  getCanvasSize: () => { width: number; height: number } | null;
}

interface DrawingCanvasProps {
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  active: boolean;
  penColor: string;
  penWidth: number;
  tool: "pen" | "marker" | "eraser";
}

export const DrawingCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>(
  ({ strokes, onStrokesChange, active, penColor, penWidth, tool }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const currentStroke = useRef<Stroke | null>(null);

    useImperativeHandle(ref, () => ({
      getImageData: (bounds) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const dpr = window.devicePixelRatio || 1;
        const crop = bounds
          ? {
              x: Math.max(0, Math.floor((bounds.x - IMAGE_EXPORT_PADDING) * dpr)),
              y: Math.max(0, Math.floor((bounds.y - IMAGE_EXPORT_PADDING) * dpr)),
              width: Math.min(canvas.width, Math.ceil((bounds.width + IMAGE_EXPORT_PADDING * 2) * dpr)),
              height: Math.min(canvas.height, Math.ceil((bounds.height + IMAGE_EXPORT_PADDING * 2) * dpr)),
            }
          : null;

        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = crop?.width || canvas.width;
        tempCanvas.height = crop?.height || canvas.height;
        const tempCtx = tempCanvas.getContext("2d");
        if (!tempCtx) return null;

        tempCtx.fillStyle = "#ffffff";
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

        if (crop) {
          tempCtx.drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, tempCanvas.width, tempCanvas.height);
        } else {
          tempCtx.drawImage(canvas, 0, 0);
        }

        return tempCanvas.toDataURL("image/png");
      },
      clearCanvas: () => onStrokesChange([]),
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

      const allStrokes = currentStroke.current ? [...strokes, currentStroke.current] : strokes;
      for (const stroke of allStrokes) {
        if (stroke.points.length < 2) continue;

        ctx.beginPath();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = stroke.width;

        if (stroke.tool === "eraser") {
          ctx.globalCompositeOperation = "destination-out";
          ctx.strokeStyle = "rgba(0,0,0,1)";
        } else {
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = stroke.color;
          ctx.globalAlpha = stroke.tool === "marker" ? 0.35 : 1;
        }

        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let index = 1; index < stroke.points.length; index += 1) {
          ctx.lineTo(stroke.points[index].x, stroke.points[index].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.globalCompositeOperation = "source-over";
    }, [strokes]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || !canvas.parentElement) return;

      const resize = () => {
        const rect = canvas.parentElement?.getBoundingClientRect();
        if (!rect) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.scale(dpr, dpr);
        }

        redraw();
      };

      const observer = new ResizeObserver(resize);
      observer.observe(canvas.parentElement);
      resize();

      return () => observer.disconnect();
    }, [redraw]);

    useEffect(() => {
      redraw();
    }, [redraw]);

    const getPos = (event: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();

      if ("touches" in event) {
        const touch = event.touches[0] || event.changedTouches[0];
        return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
      }

      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const startDraw = (event: React.MouseEvent | React.TouchEvent) => {
      if (!active) return;

      event.preventDefault();
      currentStroke.current = {
        points: [getPos(event)],
        color: penColor,
        width: penWidth,
        tool,
      };
      setIsDrawing(true);
    };

    const draw = (event: React.MouseEvent | React.TouchEvent) => {
      if (!active || !isDrawing || !currentStroke.current) return;

      event.preventDefault();
      currentStroke.current.points.push(getPos(event));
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
        className={`absolute inset-0 ${active ? "z-20 cursor-crosshair" : "pointer-events-none z-10"}`}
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
  },
);

DrawingCanvas.displayName = "DrawingCanvas";
