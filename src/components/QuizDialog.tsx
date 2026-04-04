import { useState } from "react";
import { StudyTopic } from "@/lib/studyData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Brain, CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface QuizQuestion {
  pergunta: string;
  alternativas: string[];
  correta: number;
  explicacao: string;
}

interface QuizDialogProps {
  topic: StudyTopic | null;
  open: boolean;
  onClose: () => void;
  onSaveResult: (payload: { topicId: string; score: number; total: number; wrongQuestions: string[] }) => void;
}

export function QuizDialog({ topic, open, onClose, onSaveResult }: QuizDialogProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentQ, setCurrentQ] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");
  const [difficulty, setDifficulty] = useState<"facil" | "medio" | "dificil">("medio");
  const [savedResult, setSavedResult] = useState(false);
  const [wrongQuestions, setWrongQuestions] = useState<string[]>([]);

  const generateQuiz = async () => {
    if (!topic) return;
    setLoading(true);
    setError("");
    setQuestions([]);
    setCurrentQ(0);
    setSelectedAnswer(null);
    setScore(0);
    setFinished(false);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const { data, error: fnError } = await supabase.functions.invoke("generate-quiz", {
        body: {
          tema: topic.tema,
          materia: topic.materia,
          dificuldade: difficulty,
          contexto: {
            dominio: topic.rating,
            errosRecentes: topic.quizErrors ?? [],
            atrasadas: topic.revisions.filter((revision) => !revision.completed && revision.scheduledDate).length,
          },
        },
      });

      clearTimeout(timeoutId);

      if (fnError) throw fnError;
      if (!data?.questions || !Array.isArray(data.questions)) {
        throw new Error("Formato de resposta inválido");
      }
      
      setQuestions(data.questions);
    } catch (e: any) {
      console.error("Quiz error:", e);
      const errorMsg = e.message?.includes("timeout") 
        ? "IA demorou demais. Tente novamente."
        : e.message || "Erro ao gerar quiz. Tente novamente.";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (idx: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(idx);
    if (idx === questions[currentQ].correta) {
      setScore((s) => s + 1);
    } else {
      setWrongQuestions((prev) => [...prev, questions[currentQ].pergunta]);
    }
  };

  const nextQuestion = () => {
    if (currentQ + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentQ((c) => c + 1);
      setSelectedAnswer(null);
    }
  };

  const resetQuiz = () => {
    setQuestions([]);
    setCurrentQ(0);
    setSelectedAnswer(null);
    setScore(0);
    setFinished(false);
    setError("");
    setSavedResult(false);
    setWrongQuestions([]);
  };

  const saveQuizResult = () => {
    if (!topic || savedResult || questions.length === 0) return;
    onSaveResult({
      topicId: topic.id,
      score,
      total: questions.length,
      wrongQuestions: Array.from(new Set(wrongQuestions)).slice(0, 3),
    });
    setSavedResult(true);
  };

  if (!topic) return null;

  const q = questions[currentQ];

  return (
    <Dialog open={open} onOpenChange={() => { onClose(); resetQuiz(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <Brain className="w-5 h-5 text-accent" />
            Quiz: {topic.tema}
          </DialogTitle>
        </DialogHeader>

        {questions.length === 0 && !loading && !error && (
          <div className="text-center py-8 space-y-4">
            <Brain className="w-12 h-12 text-accent mx-auto" />
            <p className="text-sm text-muted-foreground">
              A IA vai gerar 5 questões sobre <strong>{topic.tema}</strong> ({topic.materia}) para testar seu conhecimento.
            </p>
            <div className="flex items-center justify-center gap-2">
              <Button variant={difficulty === "facil" ? "default" : "outline"} size="sm" onClick={() => setDifficulty("facil")}>Fácil</Button>
              <Button variant={difficulty === "medio" ? "default" : "outline"} size="sm" onClick={() => setDifficulty("medio")}>Médio</Button>
              <Button variant={difficulty === "dificil" ? "default" : "outline"} size="sm" onClick={() => setDifficulty("dificil")}>Difícil</Button>
            </div>
            <Button onClick={generateQuiz} className="gap-2">
              <Brain className="w-4 h-4" /> Gerar Quiz com IA
            </Button>
          </div>
        )}

        {loading && (
          <div className="text-center py-12 space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
            <p className="text-sm text-muted-foreground">Gerando questões com IA...</p>
          </div>
        )}

        {error && (
          <div className="text-center py-8 space-y-4">
            <XCircle className="w-10 h-10 text-destructive mx-auto" />
            <p className="text-sm text-destructive">{error}</p>
            <Button onClick={generateQuiz} variant="outline">Tentar novamente</Button>
          </div>
        )}

        {q && !finished && (
          <div className="space-y-4">
            <div className="flex justify-between items-center text-sm text-muted-foreground">
              <span>Questão {currentQ + 1} de {questions.length}</span>
              <span>Acertos: {score}</span>
            </div>

            <p className="font-medium">{q.pergunta}</p>

            <div className="space-y-2">
              {q.alternativas.map((alt, i) => {
                let style = "border-border hover:border-primary/40 hover:bg-primary/5";
                if (selectedAnswer !== null) {
                  if (i === q.correta) style = "border-secondary bg-secondary/10 text-foreground";
                  else if (i === selectedAnswer) style = "border-destructive bg-destructive/10 text-foreground";
                  else style = "border-border opacity-50";
                }
                return (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i)}
                    disabled={selectedAnswer !== null}
                    className={`w-full text-left p-3 rounded-lg border-2 text-sm transition-all ${style}`}
                  >
                    <span className="font-medium mr-2">{String.fromCharCode(65 + i)})</span>
                    {alt}
                  </button>
                );
              })}
            </div>

            {selectedAnswer !== null && (
              <div className="space-y-3">
                <div className={`p-3 rounded-lg text-sm ${selectedAnswer === q.correta ? "bg-secondary/10 text-secondary" : "bg-destructive/10 text-destructive"}`}>
                  {selectedAnswer === q.correta ? (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" /> Correto!
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4" /> Incorreto
                    </div>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{q.explicacao}</p>
                <Button onClick={nextQuestion} size="sm">
                  {currentQ + 1 >= questions.length ? "Ver resultado" : "Próxima"}
                </Button>
              </div>
            )}
          </div>
        )}

        {finished && (
          <div className="text-center py-6 space-y-4">
            <div className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center text-2xl font-heading font-bold
              ${score >= questions.length * 0.7 ? "bg-secondary/15 text-secondary" : score >= questions.length * 0.4 ? "bg-accent/15 text-accent" : "bg-destructive/15 text-destructive"}`}
            >
              {score}/{questions.length}
            </div>
            <p className="font-heading font-semibold text-lg">
              {score >= questions.length * 0.7 ? "Excelente! 🎉" : score >= questions.length * 0.4 ? "Bom trabalho! 💪" : "Continue estudando! 📚"}
            </p>
            <p className="text-sm text-muted-foreground">
              Você acertou {score} de {questions.length} questões
            </p>
            <div>
              <Button size="sm" variant="outline" onClick={saveQuizResult} disabled={savedResult}>
                {savedResult ? "Resultado salvo" : "Salvar desempenho no tema"}
              </Button>
            </div>
            <div className="flex gap-2 justify-center">
              <Button onClick={generateQuiz} variant="outline" className="gap-1.5">
                <Brain className="w-3.5 h-3.5" /> Novo quiz
              </Button>
              <Button onClick={() => { onClose(); resetQuiz(); }}>Fechar</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
