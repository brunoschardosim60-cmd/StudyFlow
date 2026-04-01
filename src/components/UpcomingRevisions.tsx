import { StudyTopic } from "@/lib/studyData";
import { SubjectBadge } from "./SubjectBadge";
import { CalendarClock } from "lucide-react";
import { motion } from "framer-motion";

interface UpcomingRevisionsProps {
  revisions: { topic: StudyTopic; revisionIndex: number; date: string }[];
}

function formatDate(iso: string) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function daysUntil(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(date + "T12:00:00");
  return Math.ceil((d.getTime() - today.getTime()) / 86400000);
}

export function UpcomingRevisions({ revisions }: UpcomingRevisionsProps) {
  if (revisions.length === 0) return null;

  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <CalendarClock className="w-5 h-5 text-primary" />
        <h3 className="font-heading font-semibold text-lg">Próximas revisões</h3>
        <span className="ml-auto bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full">
          {revisions.length} nos próximos 7 dias
        </span>
      </div>
      <div className="space-y-2 max-h-[200px] overflow-y-auto">
        {revisions.map(({ topic, revisionIndex, date }, i) => {
          const days = daysUntil(date);
          return (
            <motion.div
              key={`${topic.id}-${revisionIndex}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
              className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex flex-col items-center justify-center shrink-0">
                <span className="text-xs font-bold text-primary">{days}d</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{topic.tema}</p>
                <p className="text-xs text-muted-foreground">R{revisionIndex + 1} · {formatDate(date)}</p>
              </div>
              <SubjectBadge subject={topic.materia} />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
