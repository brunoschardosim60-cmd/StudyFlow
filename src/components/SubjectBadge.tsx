import { Subject, SUBJECT_COLORS } from "@/lib/studyData";

export function SubjectBadge({ subject }: { subject: Subject }) {
  return (
    <span className={`subject-badge text-primary-foreground ${SUBJECT_COLORS[subject]}`}>
      {subject}
    </span>
  );
}
