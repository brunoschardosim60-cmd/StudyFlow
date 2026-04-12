import {
  Pencil, Eraser, Trash2, StickyNote, Undo2, BrainCircuit,
} from "lucide-react";

const PEN_COLORS = ["#000000", "#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6"];
const PEN_WIDTHS = [2, 4, 6];
const STICKY_COLORS = ["#fef08a", "#fbcfe8", "#bfdbfe", "#bbf7d0", "#e9d5ff"];

interface DrawingToolbarProps {
  tool: "pen" | "eraser";
  onToolChange: (tool: "pen" | "eraser") => void;
  penColor: string;
  onColorChange: (color: string) => void;
  penWidth: number;
  onWidthChange: (width: number) => void;
  onClear: () => void;
  onUndo: () => void;
  onAddSticky: (color: string) => void;
  mathStatus: "idle" | "processing" | "resolved";
  autoSolveEnabled: boolean;
  onToggleAutoSolve: (enabled: boolean) => void;
  onSolveNow: () => void;
  solvingMath: boolean;
}

export function DrawingToolbar({
  tool,
  onToolChange,
  penColor,
  onColorChange,
  penWidth,
  onWidthChange,
  onClear,
  onUndo,
  onAddSticky,
  mathStatus,
  autoSolveEnabled,
  onToggleAutoSolve,
  onSolveNow,
  solvingMath,
}: DrawingToolbarProps) {
  const statusStyles: Record<DrawingToolbarProps["mathStatus"], string> = {
    idle: "bg-muted-foreground/40",
    processing: "bg-sky-500 animate-pulse",
    resolved: "bg-emerald-500",
  };

  const statusLabel: Record<DrawingToolbarProps["mathStatus"], string> = {
    idle: "Auto-solver ocioso",
    processing: "Auto-solver processando",
    resolved: "Auto-solver resolveu",
  };

  return (
    <div className="flex items-center gap-1 border-b border-border px-3 py-1.5 bg-card/50 overflow-x-auto whitespace-nowrap">
      {/* Tools */}
      <ToolBtn active={tool === "pen"} onClick={() => onToolChange("pen")} title="Caneta">
        <Pencil className="w-4 h-4" />
      </ToolBtn>
      <ToolBtn active={tool === "eraser"} onClick={() => onToolChange("eraser")} title="Borracha">
        <Eraser className="w-4 h-4" />
      </ToolBtn>

      <div className="w-px h-5 bg-border mx-1" />

      {/* Colors */}
      {PEN_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onColorChange(color)}
          className={`w-5 h-5 rounded-full border-2 transition-all ${
            penColor === color ? "ring-2 ring-primary scale-110 border-primary" : "border-border"
          }`}
          style={{ backgroundColor: color }}
          title={color}
        />
      ))}

      <div className="w-px h-5 bg-border mx-1" />

      {/* Widths */}
      {PEN_WIDTHS.map((w) => (
        <button
          key={w}
          type="button"
          onClick={() => onWidthChange(w)}
          className={`flex items-center justify-center w-7 h-7 rounded-md transition-all ${
            penWidth === w ? "bg-primary/20 text-primary" : "text-muted-foreground hover:bg-muted"
          }`}
          title={`${w}px`}
        >
          <div className="rounded-full bg-current" style={{ width: w + 2, height: w + 2 }} />
        </button>
      ))}

      <div className="w-px h-5 bg-border mx-1" />

      {/* Sticky notes */}
      {STICKY_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onAddSticky(color)}
          className="w-5 h-5 rounded border border-border hover:scale-110 transition-transform flex items-center justify-center"
          style={{ backgroundColor: color }}
          title="Adicionar post-it"
        >
          <StickyNote className="w-3 h-3 opacity-50" />
        </button>
      ))}

      <div className="w-px h-5 bg-border mx-1" />

      <span className="inline-flex items-center gap-1.5 px-1.5" title={statusLabel[mathStatus]}>
        <span className={`h-2.5 w-2.5 rounded-full ${statusStyles[mathStatus]}`} />
        <span className="text-[11px] text-muted-foreground hidden sm:inline">IA</span>
      </span>

      <button
        type="button"
        onClick={() => onToggleAutoSolve(!autoSolveEnabled)}
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
          autoSolveEnabled
            ? "bg-primary/15 text-primary"
            : "bg-muted text-muted-foreground"
        }`}
        title="Ativar/desativar auto-solver"
      >
        Auto-solver {autoSolveEnabled ? "ON" : "OFF"}
      </button>

      <button
        type="button"
        onClick={onSolveNow}
        disabled={solvingMath}
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
        title="Resolver agora"
      >
        {solvingMath ? <span className="h-3 w-3 rounded-full border-2 border-primary border-r-transparent animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
        Resolver agora
      </button>

      <div className="w-px h-5 bg-border mx-1" />

      <ToolBtn onClick={onUndo} title="Desfazer traço">
        <Undo2 className="w-4 h-4" />
      </ToolBtn>
      <ToolBtn onClick={onClear} title="Limpar tudo">
        <Trash2 className="w-4 h-4" />
      </ToolBtn>
    </div>
  );
}

function ToolBtn({ active, onClick, children, title }: { active?: boolean; onClick: () => void; children: React.ReactNode; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-md transition-all ${
        active
          ? "bg-primary/20 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
