import { StudyTopic } from "@/lib/studyData";
import { SubjectBadge } from "./SubjectBadge";
import { AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

interface OverdueRevisionsProps {
  revisions: { topic: StudyTopic; revisionIndex: number; date: string }[];
  onComplete: (topicId: string, revisionIndex: number) => void;
}

function formatDate(iso: string) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function daysOverdue(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(date + "T12:00:00");
  return Math.floor((today.getTime() - d.getTime()) / 86400000);
}

export function OverdueRevisions({ revisions, onComplete }: OverdueRevisionsProps) {
  if (revisions.length === 0) return null;

  return (
    <div className="glass-card rounded-xl p-5 border-destructive/30">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="w-5 h-5 text-destructive" />
        <h3 className="font-heading font-semibold text-lg">Revisões atrasadas</h3>
        <span className="ml-auto bg-destructive/10 text-destructive text-xs font-bold px-2.5 py-1 rounded-full">
          {revisions.length} atrasada{revisions.length > 1 ? "s" : ""}
        </span>
      </div>
      <div className="space-y-2">
        {revisions.map(({ topic, revisionIndex, date }, i) => (
          <motion.div
            key={`${topic.id}-${revisionIndex}`}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-destructive/5 hover:bg-destructive/10 transition-colors"
          >
            <button
              onClick={() => onComplete(topic.id, revisionIndex)}
              className="w-6 h-6 rounded-full border-2 border-destructive/40 hover:border-destructive hover:bg-destructive/10 transition-all flex items-center justify-center shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{topic.tema}</p>
              <p className="text-xs text-destructive/70">
                R{revisionIndex + 1} · {formatDate(date)} · {daysOverdue(date)} dia{daysOverdue(date) > 1 ? "s" : ""} atrasado
              </p>
            </div>
            <SubjectBadge subject={topic.materia} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
