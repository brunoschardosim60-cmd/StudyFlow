import { StudyTopic } from "@/lib/studyData";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, NotebookPen, PlayCircle, Sparkles } from "lucide-react";

interface StudyCoachPanelProps {
  weakTopics: StudyTopic[];
  missingNotesTopics: StudyTopic[];
  missingFlashcardsTopics: StudyTopic[];
  onStartStudy: (topic: StudyTopic) => void;
  onOpenNotes: (topic: StudyTopic) => void;
  onOpenQuiz: (topic: StudyTopic) => void;
}

export function StudyCoachPanel({
  weakTopics,
  missingNotesTopics,
  missingFlashcardsTopics,
  onStartStudy,
  onOpenNotes,
  onOpenQuiz,
}: StudyCoachPanelProps) {
  const topWeak = weakTopics.slice(0, 3);
  const topNotes = missingNotesTopics.slice(0, 2);
  const topFlashcards = missingFlashcardsTopics.slice(0, 2);
  const visibleSections = [
    topWeak.length > 0 ? "weak" : null,
    topNotes.length > 0 ? "notes" : null,
    topFlashcards.length > 0 ? "flashcards" : null,
  ].filter(Boolean);

  if (visibleSections.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[24px] border border-border/70 bg-card/85 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h3 className="font-heading text-lg font-semibold">Proximas melhores acoes</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Pequenos empurroes baseados no que esta faltando ou ficou mais fragil.
      </p>

      <div className={`mt-4 grid gap-4 ${visibleSections.length >= 3 ? "xl:grid-cols-3" : visibleSections.length === 2 ? "xl:grid-cols-2" : ""}`}>
        {topWeak.length > 0 ? (
          <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
            <div className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-accent" />
              <p className="font-medium">Temas mais frageis</p>
            </div>
            <div className="mt-3 space-y-3">
              {topWeak.map((topic) => (
                <div key={topic.id} className="rounded-xl border border-border/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{topic.tema}</p>
                    <Badge variant="outline">{topic.rating || 0}/5</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {topic.quizErrors?.length ?? 0} erro{(topic.quizErrors?.length ?? 0) === 1 ? "" : "s"} recentes no quiz
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="flex-1" onClick={() => onOpenQuiz(topic)}>Treinar</Button>
                    <Button size="sm" variant="outline" className="flex-1 bg-background/80" onClick={() => onStartStudy(topic)}>Estudar</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {topNotes.length > 0 ? (
          <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
            <div className="flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-primary" />
              <p className="font-medium">Temas sem notas</p>
            </div>
            <div className="mt-3 space-y-3">
              {topNotes.map((topic) => (
                <div key={topic.id} className="rounded-xl border border-border/50 p-3">
                  <p className="truncate text-sm font-medium">{topic.tema}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Adicione contexto para a IA gerar melhor.</p>
                  <Button size="sm" variant="outline" className="mt-3 w-full bg-background/80" onClick={() => onOpenNotes(topic)}>
                    Abrir anotacoes
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {topFlashcards.length > 0 ? (
          <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
            <div className="flex items-center gap-2">
              <PlayCircle className="h-4 w-4 text-secondary" />
              <p className="font-medium">Temas sem flashcards</p>
            </div>
            <div className="mt-3 space-y-3">
              {topFlashcards.map((topic) => (
                <div key={topic.id} className="rounded-xl border border-border/50 p-3">
                  <p className="truncate text-sm font-medium">{topic.tema}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Bom candidato para consolidar retencao rapida.</p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1 bg-background/80" onClick={() => onOpenNotes(topic)}>
                      Gerar cards
                    </Button>
                    <Button size="sm" className="flex-1" onClick={() => onStartStudy(topic)}>
                      Revisar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
