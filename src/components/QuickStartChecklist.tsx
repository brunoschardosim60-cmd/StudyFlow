import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, Brain, CheckCircle2, PlayCircle } from "lucide-react";

interface QuickStartChecklistProps {
  isLoggedIn: boolean;
  topicCount: number;
  sessionCount: number;
  hasStartedStudySession: boolean;
  onCreateTopic: () => void;
  onStartStudy: () => void;
}

export function QuickStartChecklist({
  isLoggedIn,
  topicCount,
  sessionCount,
  hasStartedStudySession,
  onCreateTopic,
  onStartStudy,
}: QuickStartChecklistProps) {
  const steps = [
    {
      id: "topic",
      title: "Criar primeiro tema",
      done: topicCount > 0,
      icon: BookOpen,
      action: onCreateTopic,
      actionLabel: "Criar tema",
      helper: "Isso monta seu cronograma de revisao.",
    },
    {
      id: "study",
      title: "Fazer a primeira sessao",
      done: topicCount === 0 ? true : sessionCount > 0 || hasStartedStudySession,
      icon: PlayCircle,
      action: onStartStudy,
      actionLabel: "Estudar agora",
      helper: "Uma sessao ja comeca a alimentar foco e metricas.",
    },
  ];

  const completedSteps = steps.filter((step) => step.done).length;
  const pendingSteps = steps.filter((step) => !step.done);

  if (pendingSteps.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[24px] border border-border/70 bg-card/85 p-4 sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            <h3 className="font-heading text-lg font-semibold">Primeiros passos</h3>
            <Badge variant="outline">{completedSteps}/{steps.length}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {isLoggedIn
              ? "Feche esse circuito uma vez e o resto do app comeca a fazer mais sentido."
              : "Voce ja pode comecar localmente e sincronizar depois quando entrar."}
          </p>
        </div>
      </div>

      <div className={`mt-4 grid gap-3 ${pendingSteps.length >= 3 ? "lg:grid-cols-3" : pendingSteps.length === 2 ? "lg:grid-cols-2" : ""}`}>
        {pendingSteps.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="rounded-2xl border border-border/60 bg-background/60 p-4 transition-colors">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  <p className="font-medium">{step.title}</p>
                </div>
                <CheckCircle2 className="h-4 w-4 text-muted-foreground/30" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{step.helper}</p>
              <Button variant="default" size="sm" className="mt-4 w-full" onClick={step.action}>
                {step.actionLabel}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
