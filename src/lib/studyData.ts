export type Subject =
  | "Matemática"
  | "Biologia"
  | "Química"
  | "Física"
  | "Português"
  | "História"
  | "Geografia"
  | "Inglês"
  | "Redação"
  | "Simulado";

export const SUBJECT_COLORS: Record<Subject, string> = {
  Matemática: "bg-subject-math",
  Biologia: "bg-subject-bio",
  Química: "bg-subject-chem",
  Física: "bg-subject-physics",
  Português: "bg-subject-portuguese",
  História: "bg-subject-history",
  Geografia: "bg-subject-geography",
  Inglês: "bg-subject-english",
  Redação: "bg-subject-redacao",
  Simulado: "bg-subject-simulado",
};

export const ALL_SUBJECTS: Subject[] = Object.keys(SUBJECT_COLORS) as Subject[];

export const REVISION_INTERVALS = [1, 3, 7, 14, 30, 60];

export interface Flashcard {
  id: string;
  frente: string;
  verso: string;
}

export type RevisionDifficulty = "easy" | "medium" | "hard";

export interface RevisionStep {
  scheduledDate: string | null;
  completed: boolean;
  completedAt?: string | null;
  difficulty?: RevisionDifficulty;
}

export interface StudyTopic {
  id: string;
  tema: string;
  materia: Subject;
  studyDate: string;
  skipWeekendsRevisions: boolean;
  revisions: RevisionStep[];
  rating: number;
  notas: string;
  flashcards: Flashcard[];
  quizAttempts: number;
  quizLastScore: number | null;
  quizErrors: string[];
  // Legacy fields kept temporarily for UI compatibility while migration completes.
  dataEstudo?: string;
  revisoes?: (string | null)[];
  concluidas?: boolean[];
}

export interface WeeklySlot {
  id: string;
  horario: string;
  dia: number;
  materia: Subject | null;
  descricao: string;
  concluido: boolean;
}

function parseLocalDate(dateStr: string): Date {
  return new Date(`${dateStr}T12:00:00`);
}

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function moveToNextBusinessDay(date: Date): Date {
  const d = new Date(date);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

function buildRevisionSteps(dates: (string | null)[], completed: boolean[] = []): RevisionStep[] {
  return dates.map((scheduledDate, index) => ({
    scheduledDate,
    completed: Boolean(completed[index]),
    completedAt: null,
    difficulty: "medium",
  }));
}

function syncLegacyFields(topic: StudyTopic): StudyTopic {
  return {
    ...topic,
    dataEstudo: topic.studyDate,
    revisoes: topic.revisions.map((r) => r.scheduledDate),
    concluidas: topic.revisions.map((r) => r.completed),
  };
}

function normalizeTopic(t: any): StudyTopic {
  const studyDate = t.studyDate ?? t.dataEstudo ?? toLocalDateStr(new Date());
  const skipWeekendsRevisions = t.skipWeekendsRevisions ?? false;

  const revisions: RevisionStep[] = Array.isArray(t.revisions)
    ? t.revisions.map((r: any) => ({
        scheduledDate: r?.scheduledDate ?? null,
        completed: Boolean(r?.completed),
        completedAt: r?.completedAt ?? null,
        difficulty: r?.difficulty ?? "medium",
      }))
    : buildRevisionSteps(t.revisoes ?? generateRevisionDates(studyDate, skipWeekendsRevisions), t.concluidas ?? []);

  return syncLegacyFields({
    id: t.id ?? crypto.randomUUID(),
    tema: t.tema ?? "Tema",
    materia: t.materia ?? "Matemática",
    studyDate,
    skipWeekendsRevisions,
    revisions,
    rating: t.rating ?? 0,
    notas: t.notas ?? "",
    flashcards: t.flashcards ?? [],
    quizAttempts: t.quizAttempts ?? 0,
    quizLastScore: t.quizLastScore ?? null,
    quizErrors: t.quizErrors ?? [],
  });
}

export function generateRevisionDates(studyDate: string, skipWeekends = false): string[] {
  const base = parseLocalDate(studyDate);

  if (!skipWeekends) {
    return REVISION_INTERVALS.map((days) => {
      const d = new Date(base);
      d.setDate(d.getDate() + days);
      return toLocalDateStr(d);
    });
  }

  const result: string[] = [];
  let cursor = new Date(base);

  for (const days of REVISION_INTERVALS) {
    cursor.setDate(cursor.getDate() + days);
    cursor = moveToNextBusinessDay(cursor);
    result.push(toLocalDateStr(cursor));
  }

  return result;
}

export function createTopic(tema: string, materia: Subject, dataEstudo: string, skipWeekends = false): StudyTopic {
  const revisoes = generateRevisionDates(dataEstudo, skipWeekends);
  return syncLegacyFields({
    id: crypto.randomUUID(),
    tema,
    materia,
    studyDate: dataEstudo,
    skipWeekendsRevisions: skipWeekends,
    revisions: buildRevisionSteps(revisoes),
    rating: 0,
    notas: "",
    flashcards: [],
    quizAttempts: 0,
    quizLastScore: null,
    quizErrors: [],
  });
}

export function toggleTopicRevision(topic: StudyTopic, index: number): StudyTopic {
  const revisions = topic.revisions.map((revision, i) => {
    if (i !== index) return revision;
    const nextCompleted = !revision.completed;
    return {
      ...revision,
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null,
    };
  });
  return syncLegacyFields({ ...topic, revisions });
}

export function rescheduleTopicRevision(topic: StudyTopic, index: number, nextDate: string): StudyTopic {
  const revisions = topic.revisions.map((revision, i) =>
    i === index
      ? { ...revision, scheduledDate: nextDate, completed: false, completedAt: null }
      : revision
  );
  return syncLegacyFields({ ...topic, revisions });
}

const STORAGE_KEY_TOPICS = "study-topics";
const STORAGE_KEY_WEEKLY = "study-weekly";

export function loadTopics(): StudyTopic[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TOPICS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.map((t: any) => normalizeTopic(t));
  } catch {
    return getDefaultTopics();
  }
}

export function saveTopics(topics: StudyTopic[]) {
  localStorage.setItem(STORAGE_KEY_TOPICS, JSON.stringify(topics));
}

export function loadWeekly(): WeeklySlot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WEEKLY);
    if (!raw) return getDefaultWeekly();
    const parsed: WeeklySlot[] = JSON.parse(raw);
    // Migrate: if missing 07:00 or 23:00 slots, regenerate
    const hours = new Set(parsed.map(s => s.horario));
    if (!hours.has("07:00") || !hours.has("23:00")) {
      const fresh = getDefaultWeekly();
      localStorage.setItem(STORAGE_KEY_WEEKLY, JSON.stringify(fresh));
      return fresh;
    }
    return parsed;
  } catch {
    return getDefaultWeekly();
  }
}

export function saveWeekly(slots: WeeklySlot[]) {
  localStorage.setItem(STORAGE_KEY_WEEKLY, JSON.stringify(slots));
}

function getDefaultTopics(): StudyTopic[] {
  return [
    createTopic("Ecologia", "Biologia", "2026-03-13"),
    createTopic("Fundamentos da matemática", "Matemática", "2026-03-17"),
    createTopic("Produtos notáveis", "Matemática", "2026-03-25"),
    createTopic("Propriedades da matéria", "Química", "2026-03-28"),
    createTopic("Razão, proporção e regra de 3", "Matemática", "2026-03-30"),
    createTopic("Termologia", "Física", "2026-03-31"),
  ];
}

export interface StudySession {
  id: string;
  topicId?: string | null;
  subject?: Subject | null;
  start: string; // ISO timestamp
  end: string | null;
  durationMs: number;
}

const STORAGE_KEY_SESSIONS = "study-sessions";

export function loadSessions(): StudySession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.map((s: any) => ({
      ...s,
      topicId: s.topicId ?? null,
      subject: s.subject ?? null,
    }));
  } catch {
    return [];
  }
}

export function saveSessions(sessions: StudySession[]) {
  localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
}

export function getStudyHoursStats(sessions: StudySession[]) {
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7)); // Monday
  const weekStr = startOfWeek.toISOString().split("T")[0];

  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  let todayMs = 0, weekMs = 0, monthMs = 0;
  for (const s of sessions) {
    if (!s.durationMs) continue;
    const dateStr = s.start.split("T")[0];
    const monthPart = dateStr.substring(0, 7);
    if (dateStr === todayStr) todayMs += s.durationMs;
    if (dateStr >= weekStr) weekMs += s.durationMs;
    if (monthPart === monthStr) monthMs += s.durationMs;
  }

  const toHours = (ms: number) => Math.round((ms / 3600000) * 10) / 10;
  return { todayHours: toHours(todayMs), weekHours: toHours(weekMs), monthHours: toHours(monthMs) };
}

export function getDailyStudyHours(sessions: StudySession[], days = 30) {
  const result: { date: string; label: string; hours: number }[] = [];
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    let totalMs = 0;
    for (const s of sessions) {
      if (!s.durationMs) continue;
      if (s.start.split("T")[0] === dateStr) totalMs += s.durationMs;
    }
    const dd = d.getDate();
    result.push({
      date: dateStr,
      label: i === 0 ? "Hoje" : `${dd}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      hours: Math.round((totalMs / 3600000) * 10) / 10,
    });
  }
  return result;
}

function getDefaultWeekly(): WeeklySlot[] {
  const slots: WeeklySlot[] = [];
  const horarios: string[] = [];
  for (let h = 7; h <= 23; h++) {
    horarios.push(`${String(h).padStart(2, "0")}:00`);
  }
  for (const horario of horarios) {
    for (let dia = 0; dia < 6; dia++) {
      slots.push({ id: crypto.randomUUID(), horario, dia, materia: null, descricao: "", concluido: false });
    }
  }
  return slots;
}

export function getTodayRevisions(topics: StudyTopic[]): { topic: StudyTopic; revisionIndex: number }[] {
  const today = new Date().toISOString().split("T")[0];
  const results: { topic: StudyTopic; revisionIndex: number }[] = [];
  for (const topic of topics) {
    topic.revisions.forEach((revision, i) => {
      if (revision.scheduledDate === today && !revision.completed) {
        results.push({ topic, revisionIndex: i });
      }
    });
  }
  return results;
}

export function getOverdueRevisions(topics: StudyTopic[]): { topic: StudyTopic; revisionIndex: number; date: string }[] {
  const today = new Date().toISOString().split("T")[0];
  const results: { topic: StudyTopic; revisionIndex: number; date: string }[] = [];
  for (const topic of topics) {
    topic.revisions.forEach((revision, i) => {
      if (revision.scheduledDate && revision.scheduledDate < today && !revision.completed) {
        results.push({ topic, revisionIndex: i, date: revision.scheduledDate });
      }
    });
  }
  return results.sort((a, b) => a.date.localeCompare(b.date));
}

export function getUpcomingRevisions(topics: StudyTopic[], days = 7): { topic: StudyTopic; revisionIndex: number; date: string }[] {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const end = new Date(today);
  end.setDate(end.getDate() + days);
  const endStr = end.toISOString().split("T")[0];
  const results: { topic: StudyTopic; revisionIndex: number; date: string }[] = [];
  for (const topic of topics) {
    topic.revisions.forEach((revision, i) => {
      if (revision.scheduledDate && !revision.completed && revision.scheduledDate > todayStr && revision.scheduledDate <= endStr) {
        results.push({ topic, revisionIndex: i, date: revision.scheduledDate });
      }
    });
  }
  return results.sort((a, b) => a.date.localeCompare(b.date));
}

export function getWeekRevisionSummary(topics: StudyTopic[]) {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay() + 1); // Monday
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6); // Sunday

  const startStr = startOfWeek.toISOString().split("T")[0];
  const endStr = endOfWeek.toISOString().split("T")[0];

  let total = 0;
  let done = 0;
  const byDay: Record<string, { total: number; done: number }> = {};

  for (const topic of topics) {
    topic.revisions.forEach((revision) => {
      const date = revision.scheduledDate;
      if (date && date >= startStr && date <= endStr) {
        total++;
        if (revision.completed) done++;
        if (!byDay[date]) byDay[date] = { total: 0, done: 0 };
        byDay[date].total++;
        if (revision.completed) byDay[date].done++;
      }
    });
  }

  return { total, done, byDay, startStr, endStr };
}

export function getStudyStats(topics: StudyTopic[]) {
  const total = topics.length;
  const totalRevisoes = topics.reduce((sum, t) => sum + t.revisions.filter((r) => r.completed).length, 0);
  const totalPossivel = topics.reduce((sum, t) => sum + t.revisions.length, 0);
  const materias = new Set(topics.map(t => t.materia)).size;
  const overdue = getOverdueRevisions(topics).length;
  return { total, totalRevisoes, totalPossivel, materias, percentual: totalPossivel > 0 ? Math.round((totalRevisoes / totalPossivel) * 100) : 0, overdue };
}
