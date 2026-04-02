import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Plus, Trash2, ChevronLeft, ChevronRight, Loader2, Pencil, Type, Maximize2, Minimize2,
} from "lucide-react";
import { toast } from "sonner";
import { RichEditor } from "@/components/notebook/RichEditor";
import {
  DrawingCanvas,
  getStrokeBounds,
  getStrokesBounds,
  type Stroke,
  type MathSuggestion,
  type DrawingCanvasRef,
} from "@/components/notebook/DrawingCanvas";
import { DrawingToolbar } from "@/components/notebook/DrawingToolbar";
import { StickyNote, type StickyNoteData } from "@/components/notebook/StickyNote";

interface NotebookPage {
  id: string;
  notebook_id: string;
  user_id: string;
  page_number: number;
  content: string;
  drawing_data: any;
}

interface Notebook {
  id: string;
  title: string;
  subject: string | null;
  cover_color: string;
}

interface DrawingState {
  strokes: Stroke[];
  stickyNotes: StickyNoteData[];
  mathSuggestions: MathSuggestion[];
}

const emptyDrawing: DrawingState = { strokes: [], stickyNotes: [], mathSuggestions: [] };
const SUGGESTION_FADE_MS = 10_000;
const STATUS_RESOLVED_MS = 1500;
const SOLVE_COOLDOWN_MS = 2500;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const normalizeStrokesForHash = (strokes: Stroke[]) =>
  strokes
    .filter((stroke) => stroke.tool === "pen")
    .map((stroke) => {
      const first = stroke.points[0];
      const last = stroke.points[stroke.points.length - 1];
      const bounds = getStrokeBounds(stroke);
      return {
        p: stroke.points.length,
        w: Math.round(stroke.width),
        c: stroke.color,
        s: first ? `${Math.round(first.x)},${Math.round(first.y)}` : "",
        e: last ? `${Math.round(last.x)},${Math.round(last.y)}` : "",
        b: bounds
          ? `${Math.round(bounds.width)},${Math.round(bounds.height)}`
          : "",
      };
    });

const hashStrokes = (strokes: Stroke[]) => JSON.stringify(normalizeStrokesForHash(strokes));

const calculateAverageStrokeDistance = (strokes: Stroke[]) => {
  if (strokes.length < 2) return 0;

  const centers = strokes
    .map((stroke) => {
      const bounds = getStrokeBounds(stroke);
      if (!bounds) return null;
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    })
    .filter((center): center is { x: number; y: number } => center !== null);

  if (centers.length < 2) return 0;

  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < centers.length; i++) {
    for (let j = i + 1; j < centers.length; j++) {
      const dx = centers[i].x - centers[j].x;
      const dy = centers[i].y - centers[j].y;
      sum += Math.hypot(dx, dy);
      pairs += 1;
    }
  }

  return pairs ? sum / pairs : 0;
};

const getAdaptiveDebounceMs = (strokes: Stroke[]) => {
  if (strokes.length <= 3) return 650;
  if (strokes.length <= 6) return 900;
  return 1200;
};

const hasLikelyMathTrigger = (strokes: Stroke[], canvasWidth: number) => {
  const horizontalStrokes = strokes
    .map((stroke) => ({ stroke, bounds: getStrokeBounds(stroke) }))
    .filter((item): item is { stroke: Stroke; bounds: NonNullable<ReturnType<typeof getStrokeBounds>> } => Boolean(item.bounds))
    .filter(({ bounds }) => bounds.width >= 20 && bounds.height > 0 && bounds.width / bounds.height >= 4);

  if (!horizontalStrokes.length) return false;

  for (let i = 0; i < horizontalStrokes.length; i++) {
    for (let j = i + 1; j < horizontalStrokes.length; j++) {
      const a = horizontalStrokes[i].bounds;
      const b = horizontalStrokes[j].bounds;
      const verticalDistance = Math.abs((a.y + a.height / 2) - (b.y + b.height / 2));
      const overlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
      const minOverlap = Math.min(a.width, b.width) * 0.4;
      if (verticalDistance <= Math.max(12, canvasWidth * 0.02) && overlap >= minOverlap) {
        return true;
      }
    }
  }

  return horizontalStrokes.some(({ bounds }) => bounds.width >= canvasWidth * 0.12);
};

export default function NotebookEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [mode, setMode] = useState<"text" | "draw">("text");
  const [expandedEditor, setExpandedEditor] = useState(false);
  const [drawTool, setDrawTool] = useState<"pen" | "eraser">("pen");
  const [penColor, setPenColor] = useState("#000000");
  const [penWidth, setPenWidth] = useState(2);
  const [solvingMath, setSolvingMath] = useState(false);
  const [mathStatus, setMathStatus] = useState<"idle" | "processing" | "resolved">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solveCacheRef = useRef<Map<string, any[]>>(new Map());
  const previousResultsRef = useRef<any[]>([]);
  const lastSolvedHashRef = useRef<string | null>(null);
  const lastSolveAtRef = useRef(0);
  const solvingMathRef = useRef(false);
  const drawingStateRef = useRef<DrawingState>(emptyDrawing);
  const canvasRef = useRef<DrawingCanvasRef>(null);

  useEffect(() => {
    if (user && id) loadData();
  }, [user, id]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (solveTimerRef.current) clearTimeout(solveTimerRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const loadData = async () => {
    try {
      const [nbRes, pagesRes] = await Promise.all([
        supabase.from("notebooks").select("*").eq("id", id!).single(),
        supabase.from("notebook_pages").select("*").eq("notebook_id", id!).order("page_number"),
      ]);

      if (nbRes.error || !nbRes.data) {
        toast.error("Caderno não encontrado");
        navigate("/notebooks");
        return;
      }

      setNotebook(nbRes.data);

      if (!pagesRes.data || pagesRes.data.length === 0) {
        const { data, error } = await supabase
          .from("notebook_pages")
          .insert({ notebook_id: id!, user_id: user!.id, page_number: 1, content: "", drawing_data: emptyDrawing as any })
          .select()
          .single();
        if (error || !data) {
          toast.error("Erro ao criar primeira página");
          navigate("/notebooks");
          return;
        }
        setPages([data]);
      } else {
        setPages(pagesRes.data);
      }
    } catch (error) {
      console.error("Erro ao carregar caderno:", error);
      toast.error("Erro ao carregar caderno. Tente novamente.");
      navigate("/notebooks");
    } finally {
      setLoading(false);
    }
  };

  // More aggressive math detection for immediate response to = or /
  const hasCompletedMathExpression = (strokes: Stroke[]) => {
    if (strokes.length < 2) return false;
    
    const penStrokes = strokes.filter((stroke) => stroke.tool === "pen");
    if (penStrokes.length < 2) return false;

    const bounds = getStrokesBounds(penStrokes);
    if (!bounds) return false;

    const horizontalCount = penStrokes.filter((s) => {
      const b = getStrokeBounds(s);
      return b && b.width / b.height > 3;
    }).length;

    return horizontalCount >= 2 || penStrokes.length >= 4;
  };

  const page = pages[currentPage];

  const getDrawingState = (): DrawingState => {
    if (!page?.drawing_data) return emptyDrawing;
    if (typeof page.drawing_data === "object" && page.drawing_data.strokes) {
      return page.drawing_data as DrawingState;
    }
    return emptyDrawing;
  };

  const drawingState = getDrawingState();

  useEffect(() => {
    drawingStateRef.current = drawingState;
  }, [drawingState]);

  useEffect(() => {
    solvingMathRef.current = solvingMath;
  }, [solvingMath]);

  const autoSave = useCallback((updates: Partial<{ content: string; drawing_data: any }>) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      if (!page) return;
      try {
        const updatePromise = Promise.all([
          supabase
            .from("notebook_pages")
            .update({ ...updates, updated_at: new Date().toISOString() })
            .eq("id", page.id),
          supabase
            .from("notebooks")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", id!),
        ]);

        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timeout")), 5000)
        );

        await Promise.race([updatePromise, timeoutPromise]);
      } catch (error) {
        console.error("AutoSave error:", error);
      }
    }, 1000);
  }, [page, id]);

  const handleContentChange = (html: string) => {
    setPages((prev) =>
      prev.map((p, i) => (i === currentPage ? { ...p, content: html } : p))
    );
    autoSave({ content: html });
  };

  const updateDrawingState = (newState: DrawingState) => {
    setPages((prev) =>
      prev.map((p, i) => (i === currentPage ? { ...p, drawing_data: newState } : p))
    );
    autoSave({ drawing_data: newState });
  };

  const removeSuggestionsNearStroke = useCallback((strokes: Stroke[], suggestions: MathSuggestion[]) => {
    if (!strokes.length || !suggestions.length) return suggestions;
    const latestStrokeBounds = getStrokeBounds(strokes[strokes.length - 1]);
    if (!latestStrokeBounds) return suggestions;

    const centerX = latestStrokeBounds.x + latestStrokeBounds.width / 2;
    const centerY = latestStrokeBounds.y + latestStrokeBounds.height / 2;

    return suggestions.filter((suggestion) => {
      const distance = Math.hypot(suggestion.x - centerX, suggestion.y - centerY);
      return distance > 40;
    });
  }, []);

  const handleStrokesChange = (strokes: Stroke[]) => {
    const filteredSuggestions = removeSuggestionsNearStroke(strokes, drawingState.mathSuggestions);
    updateDrawingState({ ...drawingState, strokes, mathSuggestions: filteredSuggestions });
  };

  const handleStickyUpdate = (updatedNote: StickyNoteData) => {
    const newNotes = drawingState.stickyNotes.map((n) =>
      n.id === updatedNote.id ? updatedNote : n
    );
    updateDrawingState({ ...drawingState, stickyNotes: newNotes });
  };

  const handleStickyDelete = (noteId: string) => {
    const newNotes = drawingState.stickyNotes.filter((n) => n.id !== noteId);
    updateDrawingState({ ...drawingState, stickyNotes: newNotes });
  };

  const addStickyNote = (color: string) => {
    const newNote: StickyNoteData = {
      id: crypto.randomUUID(),
      x: 50 + Math.random() * 100,
      y: 50 + Math.random() * 100,
      width: 160,
      height: 120,
      text: "",
      color,
    };
    updateDrawingState({
      ...drawingState,
      stickyNotes: [...drawingState.stickyNotes, newNote],
    });
  };

  const undoStroke = () => {
    if (drawingState.strokes.length === 0) return;
    const newStrokes = drawingState.strokes.slice(0, -1);
    updateDrawingState({ ...drawingState, strokes: newStrokes });
  };

  const clearDrawing = () => {
    updateDrawingState({ ...drawingState, strokes: [], mathSuggestions: [] });
    previousResultsRef.current = [];
    canvasRef.current?.clearCanvas();
  };

  const getSolveContext = (strokes: Stroke[]) => {
    const penStrokes = strokes.filter((stroke) => stroke.tool === "pen");
    const metrics = canvasRef.current?.getCanvasSize();
    const canvasWidth = metrics?.width || 800;
    const canvasHeight = metrics?.height || 600;
    return { penStrokes, canvasWidth, canvasHeight };
  };

  const passesPrefilter = (strokes: Stroke[]) => {
    const { penStrokes, canvasWidth } = getSolveContext(strokes);
    if (penStrokes.length < 2) return false;

    const bounds = getStrokesBounds(penStrokes);
    if (!bounds) return false;

    const minSize = canvasWidth * 0.03;
    if (bounds.width < minSize || bounds.height < minSize) return false;

    const avgDistance = calculateAverageStrokeDistance(penStrokes);
    if (avgDistance > canvasWidth * 0.6) return false;

    // More aggressive trigger: either math pattern OR completed expression
    const hasMathPattern = hasLikelyMathTrigger(penStrokes, canvasWidth);
    const hasCompleted = hasCompletedMathExpression(penStrokes);

    return hasMathPattern || hasCompleted;
  };

  const setResolvedStatus = () => {
    setMathStatus("resolved");
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => {
      setMathStatus("idle");
    }, STATUS_RESOLVED_MS);
  };

  const buildSuggestions = (solutions: any[], strokes: Stroke[]): MathSuggestion[] => {
    const now = Date.now();
    const { canvasWidth, canvasHeight } = getSolveContext(strokes);

    return solutions.map((solution: any) => {
      const strokeHeightPercent = Number(solution.stroke_height ?? 0);
      const strokeHeightPx = (strokeHeightPercent / 100) * canvasHeight;
      const fontSize = clamp(strokeHeightPx || canvasWidth * 0.035, 14, 44);
      const isCorrection = Boolean(solution.is_correction) || solution.user_answer === false;
      const expression = String(solution.expression ?? "");
      const text = expression.includes("=") ? `= ${solution.result}` : String(solution.result ?? "");

      return {
        id: crypto.randomUUID(),
        x: (Number(solution.x_percent ?? 0) / 100) * canvasWidth,
        y: (Number(solution.y_percent ?? 0) / 100) * canvasHeight,
        text,
        accepted: false,
        fontSize,
        createdAt: now,
        expiresAt: now + SUGGESTION_FADE_MS,
        isError: isCorrection,
      };
    });
  };

  const applySolutions = (solutions: any[], strokes: Stroke[]) => {
    if (!solutions.length) {
      setMathStatus("idle");
      return;
    }

    const newSuggestions = buildSuggestions(solutions, strokes);
    const currentState = drawingStateRef.current;
    updateDrawingState({
      ...currentState,
      mathSuggestions: [...currentState.mathSuggestions, ...newSuggestions],
    });
    setResolvedStatus();
  };

  const solveMath = async (strokes: Stroke[]) => {
    const imageData = canvasRef.current?.getImageData();
    if (!imageData) return;

    setSolvingMath(true);
    setMathStatus("processing");
    try {
      const { data, error } = await supabase.functions.invoke("solve-math", {
        body: {
          imageBase64: imageData,
          previousResults: previousResultsRef.current,
        },
      });

      if (error) throw error;

      if (data?.solutions && data.solutions.length > 0) {
        previousResultsRef.current = data.solutions;
        applySolutions(data.solutions, strokes);
      } else {
        setMathStatus("idle");
      }
    } catch (e) {
      console.error("Math solve error:", e);
      const now = Date.now();
      const errorSuggestion: MathSuggestion = {
        id: crypto.randomUUID(),
        x: 24,
        y: 40,
        text: "Erro ao resolver",
        accepted: false,
        fontSize: 18,
        createdAt: now,
        expiresAt: now + SUGGESTION_FADE_MS,
        isError: true,
      };
      const currentState = drawingStateRef.current;
      updateDrawingState({
        ...currentState,
        mathSuggestions: [...currentState.mathSuggestions, errorSuggestion],
      });
      setMathStatus("idle");
    } finally {
      setSolvingMath(false);
    }
  };

  const handleAutoSolve = useCallback((strokes: Stroke[]) => {
    if (solvingMathRef.current) return;
    if (!passesPrefilter(strokes)) return;

    const strokeHash = hashStrokes(strokes);
    const now = Date.now();
    if (strokeHash === lastSolvedHashRef.current && now - lastSolveAtRef.current < SOLVE_COOLDOWN_MS) {
      return;
    }

    const cachedSolutions = solveCacheRef.current.get(strokeHash);
    if (cachedSolutions) {
      applySolutions(cachedSolutions, strokes);
      lastSolvedHashRef.current = strokeHash;
      lastSolveAtRef.current = now;
      return;
    }

    if (solveTimerRef.current) clearTimeout(solveTimerRef.current);

    solveTimerRef.current = setTimeout(async () => {
      await solveMath(strokes);
      const latest = previousResultsRef.current;
      if (latest?.length) {
        solveCacheRef.current.set(strokeHash, latest);
        lastSolvedHashRef.current = strokeHash;
        lastSolveAtRef.current = Date.now();
      }
    }, getAdaptiveDebounceMs(strokes));
  }, [applySolutions, passesPrefilter]);

  useEffect(() => {
    if (!drawingState.mathSuggestions.length) return;

    const timer = setInterval(() => {
      const now = Date.now();
      const activeSuggestions = drawingState.mathSuggestions.filter(
        (suggestion) => (suggestion.expiresAt ?? now + 1) > now
      );
      if (activeSuggestions.length !== drawingState.mathSuggestions.length) {
        updateDrawingState({ ...drawingState, mathSuggestions: activeSuggestions });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [drawingState, updateDrawingState]);

  const addPage = async () => {
    const newPageNum = pages.length + 1;
    const { data } = await supabase
      .from("notebook_pages")
      .insert({
        notebook_id: id!,
        user_id: user!.id,
        page_number: newPageNum,
        content: "",
        drawing_data: emptyDrawing as any,
      })
      .select()
      .single();
    if (data) {
      setPages((prev) => [...prev, data]);
      setCurrentPage(pages.length);
      toast.success("Página adicionada!");
    }
  };

  const deletePage = async () => {
    if (pages.length <= 1) return;
    const pageToDelete = pages[currentPage];
    await supabase.from("notebook_pages").delete().eq("id", pageToDelete.id);
    const newPages = pages.filter((_, i) => i !== currentPage);
    setPages(newPages);
    setCurrentPage(Math.min(currentPage, newPages.length - 1));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="container max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/notebooks")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-heading font-bold text-lg truncate flex-1">{notebook?.title}</h1>

          {/* Mode toggle */}
          <div className="flex items-center bg-muted rounded-lg p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`flex items-center gap-1 px-3 py-1 rounded-md text-sm font-medium transition-all ${
                mode === "text" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Type className="w-4 h-4" />
              Texto
            </button>
            <button
              type="button"
              onClick={() => setMode("draw")}
              className={`flex items-center gap-1 px-3 py-1 rounded-md text-sm font-medium transition-all ${
                mode === "draw" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Pencil className="w-4 h-4" />
              Desenhar
            </button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setExpandedEditor((v) => !v)}
            className="h-8 w-8"
            title={expandedEditor ? "Voltar tamanho normal" : "Ampliar para tela toda"}
          >
            {expandedEditor ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>

          {/* Page nav */}
          <div className="flex items-center gap-1 ml-auto">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
              disabled={currentPage === 0}
              className="h-8 w-8"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm text-muted-foreground min-w-[60px] text-center">
              {currentPage + 1} / {pages.length}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.min(pages.length - 1, p + 1))}
              disabled={currentPage === pages.length - 1}
              className="h-8 w-8"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={addPage} className="h-8 w-8">
              <Plus className="w-4 h-4" />
            </Button>
            {pages.length > 1 && (
              <Button variant="ghost" size="icon" onClick={deletePage} className="h-8 w-8 text-destructive">
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Drawing toolbar when in draw mode */}
      {mode === "draw" && (
        <DrawingToolbar
          tool={drawTool}
          onToolChange={setDrawTool}
          penColor={penColor}
          onColorChange={setPenColor}
          penWidth={penWidth}
          onWidthChange={setPenWidth}
          onClear={clearDrawing}
          onUndo={undoStroke}
          onAddSticky={addStickyNote}
          mathStatus={mathStatus}
        />
      )}

      {/* Editor */}
      <div className={`flex-1 ${expandedEditor ? "w-full px-2 sm:px-4 py-2" : "container max-w-5xl mx-auto px-4 py-4"}`}>
        <div className={`relative ${expandedEditor ? "h-[calc(100vh-130px)]" : "h-full"}`}>
          <RichEditor
            content={page?.content || ""}
            onChange={handleContentChange}
            userId={user!.id}
            notebookId={id!}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
          />

          {/* Drawing canvas overlay */}
          <DrawingCanvas
            ref={canvasRef}
            strokes={drawingState.strokes}
            onStrokesChange={handleStrokesChange}
            mathSuggestions={drawingState.mathSuggestions}
            onAutoSolve={handleAutoSolve}
            active={mode === "draw"}
            penColor={penColor}
            penWidth={penWidth}
            tool={drawTool}
          />

          {mode === "draw" && solvingMath && (
            <div className="absolute top-3 right-3 z-30 rounded-full bg-background/80 border border-border px-2 py-1 text-xs text-muted-foreground flex items-center gap-1.5 backdrop-blur-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Processando
            </div>
          )}

          {/* Sticky notes */}
          {drawingState.stickyNotes.map((note) => (
            <StickyNote
              key={note.id}
              note={note}
              onUpdate={handleStickyUpdate}
              onDelete={handleStickyDelete}
              active={mode === "draw"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
