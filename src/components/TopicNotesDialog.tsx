import { useState } from "react";
import { StudyTopic, Flashcard } from "@/lib/studyData";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { StickyNote, Layers, Plus, Trash2, RotateCcw, Sparkles, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { reportError } from "@/lib/errorHandling";

interface TopicNotesDialogProps {
  topic: StudyTopic | null;
  open: boolean;
  onClose: () => void;
  onUpdateNotes: (topicId: string, notas: string) => void;
  onUpdateFlashcards: (topicId: string, flashcards: Flashcard[]) => void;
}

interface GeneratedFlashcardPayload {
  frente: string;
  verso: string;
}

interface GenerateFlashcardsResponse {
  flashcards?: GeneratedFlashcardPayload[];
}

export function TopicNotesDialog({ topic, open, onClose, onUpdateNotes, onUpdateFlashcards }: TopicNotesDialogProps) {
  const [tab, setTab] = useState<"notas" | "flashcards">("notas");
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");
  const [flippedCards, setFlippedCards] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);

  if (!topic) return null;

  const addFlashcard = () => {
    if (!newFront.trim() || !newBack.trim()) return;
    const card: Flashcard = { id: crypto.randomUUID(), frente: newFront.trim(), verso: newBack.trim() };
    onUpdateFlashcards(topic.id, [...topic.flashcards, card]);
    setNewFront("");
    setNewBack("");
  };

  const removeFlashcard = (cardId: string) => {
    onUpdateFlashcards(topic.id, topic.flashcards.filter((c) => c.id !== cardId));
  };

  const toggleFlip = (cardId: string) => {
    setFlippedCards((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const generateFlashcards = async () => {
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke<GenerateFlashcardsResponse>("generate-flashcards", {
        body: {
          tema: topic.tema,
          materia: topic.materia,
          notas: topic.notas,
          quantidade: 5,
        },
      });
      if (error) throw error;
      const cards: Flashcard[] = (data?.flashcards || []).map((card) => ({
        id: crypto.randomUUID(),
        frente: card.frente,
        verso: card.verso,
      }));

      const map = new Map<string, Flashcard>();
      [...topic.flashcards, ...cards].forEach((card) => {
        const key = `${card.frente.trim().toLowerCase()}::${card.verso.trim().toLowerCase()}`;
        if (!map.has(key)) map.set(key, card);
      });
      const nextCards = Array.from(map.values());

      onUpdateFlashcards(topic.id, nextCards);
      toast.success(`${cards.length} flashcards prontos para revisar.`);
    } catch (e) {
      reportError("Erro ao gerar flashcards do topico:", e, { devOnly: true });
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
          <DialogDescription>
            Edite as anotacoes e organize os flashcards deste tema em um unico lugar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
          <button
            onClick={() => setTab("notas")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all
              ${tab === "notas" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"}`}
          >
            <StickyNote className="w-3.5 h-3.5" /> Anotacoes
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
            placeholder="Escreva aqui os pontos principais deste tema..."
            className="min-h-[200px] resize-none"
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Input
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder="Frente do card"
              />
              <Input
                value={newBack}
                onChange={(e) => setNewBack(e.target.value)}
                placeholder="Verso do card"
                onKeyDown={(e) => e.key === "Enter" && addFlashcard()}
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={addFlashcard} size="sm" className="gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Adicionar flashcard
              </Button>
              <Button onClick={generateFlashcards} size="sm" variant="outline" disabled={generating} className="gap-1.5">
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Gerar automaticamente
              </Button>
            </div>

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
                Ainda nao ha flashcards para este tema. Voce pode criar um agora ou gerar uma primeira leva automaticamente.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
