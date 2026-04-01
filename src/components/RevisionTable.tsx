import { StudyTopic, REVISION_INTERVALS } from "@/lib/studyData";
import { SubjectBadge } from "./SubjectBadge";
import { StarRating } from "./StarRating";
import { Check, Trash2, StickyNote, Brain } from "lucide-react";
import { motion } from "framer-motion";

interface RevisionTableProps {
  topics: StudyTopic[];
  onToggleRevision: (topicId: string, index: number) => void;
  onRatingChange: (topicId: string, rating: number) => void;
  onDelete: (topicId: string) => void;
  onOpenNotes: (topic: StudyTopic) => void;
  onOpenQuiz: (topic: StudyTopic) => void;
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function isOverdue(iso: string | null) {
  if (!iso) return false;
  return iso < new Date().toISOString().split("T")[0];
}

export function RevisionTable({ topics, onToggleRevision, onRatingChange, onDelete, onOpenNotes, onOpenQuiz }: RevisionTableProps) {
  return (
    <div className="glass-card rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left p-3 font-heading font-semibold">Tema</th>
              <th className="text-left p-3 font-heading font-semibold">Matéria</th>
              <th className="text-center p-3 font-heading font-semibold">Estudo</th>
              {REVISION_INTERVALS.map((d, i) => (
                <th key={i} className="text-center p-3 font-heading font-semibold whitespace-nowrap">
                  R{i + 1} <span className="text-xs text-muted-foreground font-normal">({d}d)</span>
                </th>
              ))}
              <th className="text-center p-3 font-heading font-semibold">Domínio</th>
              <th className="p-3 font-heading font-semibold text-center">Ações</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((topic, rowIdx) => (
              <motion.tr
                key={topic.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: rowIdx * 0.03 }}
                className="border-b border-border/50 hover:bg-muted/20 transition-colors"
              >
                <td className="p-3 font-medium max-w-[200px] truncate">{topic.tema}</td>
                <td className="p-3"><SubjectBadge subject={topic.materia} /></td>
                <td className="p-3 text-center text-muted-foreground text-xs">{formatDate(topic.dataEstudo)}</td>
                {topic.revisoes.map((date, i) => (
                  <td key={i} className="p-3 text-center">
                    <button
                      onClick={() => onToggleRevision(topic.id, i)}
                      className={`w-7 h-7 rounded-md border-2 transition-all flex items-center justify-center mx-auto
                        ${topic.concluidas[i]
                          ? "bg-secondary border-secondary text-secondary-foreground"
                          : isOverdue(date) && !topic.concluidas[i]
                            ? "border-destructive/50 bg-destructive/5"
                            : "border-border hover:border-primary/50"
                        }`}
                    >
                      {topic.concluidas[i] && <Check className="w-4 h-4" />}
                    </button>
                    <p className={`text-[10px] mt-1 ${isOverdue(date) && !topic.concluidas[i] ? "text-destructive" : "text-muted-foreground"}`}>
                      {formatDate(date)}
                    </p>
                  </td>
                ))}
                <td className="p-3">
                  <StarRating rating={topic.rating} onChange={(r) => onRatingChange(topic.id, r)} />
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-1 justify-center">
                    <button
                      onClick={() => onOpenNotes(topic)}
                      title="Anotações e Flashcards"
                      className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all"
                    >
                      <StickyNote className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onOpenQuiz(topic)}
                      title="Quiz com IA"
                      className="p-1.5 rounded-md text-muted-foreground hover:text-accent hover:bg-accent/10 transition-all"
                    >
                      <Brain className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDelete(topic.id)}
                      title="Excluir"
                      className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
