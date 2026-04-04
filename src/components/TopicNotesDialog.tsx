import { useState } from "react";
import { StudyTopic, Flashcard } from "@/lib/studyData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { StickyNote, Layers, Plus, Trash2, RotateCcw, Sparkles, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface TopicNotesDialogProps {
  topic: StudyTopic | null;
  open: boolean;
  onClose: () => void;
  onUpdateNotes: (topicId: string, notas: string) => void;
  onUpdateFlashcards: (topicId: string, flashcards: Flashcard[]) => void;
}

export function TopicNotesDialog({ topic, open, onClose, onUpdateNotes, onUpdateFlashcards }: TopicNotesDialogProps) {
  const [tab, setTab] = useState<"notas" | "flashcards">("notas");
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");
  const [flippedCards, setFlippedCards] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);
  const [mergeMode, setMergeMode] = useState<"merge" | "replace" | "dedupe">("dedupe");
  const [generateCount, setGenerateCount] = useState<5 | 8>(5);

  if (!topic) return null;

  const addFlashcard = () => {
    if (!newFront.trim() || !newBack.trim()) return;
    const card: Flashcard = { id: crypto.randomUUID(), frente: newFront.trim(), verso: newBack.trim() };
    onUpdateFlashcards(topic.id, [...topic.flashcards, card]);
    setNewFront("");
    setNewBack("");
  };

  const removeFlashcard = (cardId: string) => {
    onUpdateFlashcards(topic.id, topic.flashcards.filter(c => c.id !== cardId));
  };

  const toggleFlip = (cardId: string) => {
    setFlippedCards(prev => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const generateFlashcards = async () => {
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-flashcards", {
        body: {
          tema: topic.tema,
          materia: topic.materia,
          notas: topic.notas,
          quantidade: generateCount,
        },
      });
      if (error) throw error;
      const cards: Flashcard[] = (data.flashcards || []).map((c: any) => ({
        id: crypto.randomUUID(),
        frente: c.frente,
        verso: c.verso,
      }));

      let nextCards: Flashcard[] = [];
      if (mergeMode === "replace") {
        nextCards = cards;
      } else if (mergeMode === "merge") {
        nextCards = [...topic.flashcards, ...cards];
      } else {
        const map = new Map<string, Flashcard>();
        [...topic.flashcards, ...cards].forEach((card) => {
          const key = `${card.frente.trim().toLowerCase()}::${card.verso.trim().toLowerCase()}`;
          if (!map.has(key)) map.set(key, card);
        });
        nextCards = Array.from(map.values());
      }

      onUpdateFlashcards(topic.id, nextCards);
      toast.success(`${cards.length} flashcards gerados com IA!`);
    } catch (e) {
      console.error(e);
      toast.error("Erro ao gerar flashcards.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <StickyNote className="w-5 h-5 text-primary" />
            {topic.tema}
          </DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
          <button
            onClick={() => setTab("notas")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all
              ${tab === "notas" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}
          >
            <StickyNote className="w-3.5 h-3.5" /> Anotações
          </button>
          <button
            onClick={() => setTab("flashcards")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all
              ${tab === "flashcards" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}
          >
            <Layers className="w-3.5 h-3.5" /> Flashcards ({topic.flashcards.length})
          </button>
        </div>

        {tab === "notas" ? (
          <Textarea
            value={topic.notas}
            onChange={(e) => onUpdateNotes(topic.id, e.target.value)}
            placeholder="Escreva suas anotações sobre este tema..."
            className="min-h-[200px] resize-none"
          />
        ) : (
          <div className="space-y-4">
            {/* Add new flashcard */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Input
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder="Frente (pergunta)..."
              />
              <Input
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder="Verso (resposta)..."
                onKeyDown={(e) => e.key === "Enter" && addFlashcard()}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={addFlashcard} size="sm" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Adicionar card
              </Button>
              <div className="flex items-center gap-1 rounded-md border px-1 py-1">
                <Button size="sm" variant={generateCount === 5 ? "default" : "ghost"} onClick={() => setGenerateCount(5)}>5</Button>
                <Button size="sm" variant={generateCount === 8 ? "default" : "ghost"} onClick={() => setGenerateCount(8)}>8</Button>
              </div>
              <div className="flex items-center gap-1 rounded-md border px-1 py-1">
                <Button size="sm" variant={mergeMode === "dedupe" ? "default" : "ghost"} onClick={() => setMergeMode("dedupe")}>Sem duplicar</Button>
                <Button size="sm" variant={mergeMode === "merge" ? "default" : "ghost"} onClick={() => setMergeMode("merge")}>Mesclar</Button>
                <Button size="sm" variant={mergeMode === "replace" ? "default" : "ghost"} onClick={() => setMergeMode("replace")}>Substituir</Button>
              </div>
              <Button onClick={generateFlashcards} size="sm" variant="outline" disabled={generating} className="gap-1.5">
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Gerar com IA
              </Button>
            </div>

            {/* Flashcard grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {topic.flashcards.map((card) => {
                const flipped = flippedCards.has(card.id);
                return (
                  <div
                    key={card.id}
                    onClick={() => toggleFlip(card.id)}
                    className="relative cursor-pointer group"
                  >
                    <div className={`p-4 rounded-xl border-2 min-h-[100px] flex items-center justify-center text-center transition-all
                      ${flipped
                        ? "bg-secondary/10 border-secondary/30"
                        : "bg-primary/5 border-primary/20 hover:border-primary/40"
                      }`}
                    >
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">
                          {flipped ? "Resposta" : "Pergunta"}
                        </p>
                        <p className="font-medium text-sm">
                          {flipped ? card.verso : card.frente}
                        </p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeFlashcard(card.id); }}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <RotateCcw className="absolute bottom-2 right-2 w-3 h-3 text-muted-foreground/40" />
                    </div>
                  </div>
                );
              })}
            </div>

            {topic.flashcards.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-6">
                Nenhum flashcard ainda. Adicione manualmente ou gere com IA!
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}