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

export interface StudyTopic {
  id: string;
  tema: string;
  materia: Subject;
  dataEstudo: string;
  revisoes: (string | null)[];
  concluidas: boolean[];
  rating: number;
  notas: string;
  flashcards: Flashcard[];
}

export interface WeeklySlot {
  id: string;
  horario: string;
  dia: number;
  materia: Subject | null;
  descricao: string;
  concluido: boolean;
}

export function generateRevisionDates(studyDate: string): string[] {
  const base = new Date(studyDate);
  return REVISION_INTERVALS.map((days) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  });
}

export function createTopic(tema: string, materia: Subject, dataEstudo: string): StudyTopic {
  const revisoes = generateRevisionDates(dataEstudo);
  return {
    id: crypto.randomUUID(),
    tema,
    materia,
    dataEstudo,
    revisoes,
    concluidas: [false, false, false, false, false, false],
    rating: 0,
    notas: "",
    flashcards: [],
  };
}

const STORAGE_KEY_TOPICS = "study-topics";
const STORAGE_KEY_WEEKLY = "study-weekly";

export function loadTopics(): StudyTopic[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TOPICS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    // Migrate old data without notas/flashcards
    return parsed.map((t: any) => ({
      ...t,
      notas: t.notas ?? "",
      flashcards: t.flashcards ?? [],
    }));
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
  start: string; // ISO timestamp
  end: string | null;
  durationMs: number;
}

const STORAGE_KEY_SESSIONS = "study-sessions";

export function loadSessions(): StudySession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    return raw ? JSON.parse(raw) : [];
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
    topic.revisoes.forEach((date, i) => {
      if (date === today && !topic.concluidas[i]) {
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
    topic.revisoes.forEach((date, i) => {
      if (date && date < today && !topic.concluidas[i]) {
        results.push({ topic, revisionIndex: i, date });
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
    topic.revisoes.forEach((date, i) => {
      if (date && !topic.concluidas[i] && date > todayStr && date <= endStr) {
        results.push({ topic, revisionIndex: i, date });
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
    topic.revisoes.forEach((date, i) => {
      if (date && date >= startStr && date <= endStr) {
        total++;
        if (topic.concluidas[i]) done++;
        if (!byDay[date]) byDay[date] = { total: 0, done: 0 };
        byDay[date].total++;
        if (topic.concluidas[i]) byDay[date].done++;
      }
    });
  }

  return { total, done, byDay, startStr, endStr };
}

export function getStudyStats(topics: StudyTopic[]) {
  const total = topics.length;
  const totalRevisoes = topics.reduce((sum, t) => sum + t.concluidas.filter(Boolean).length, 0);
  const totalPossivel = total * 6;
  const materias = new Set(topics.map(t => t.materia)).size;
  const overdue = getOverdueRevisions(topics).length;
  return { total, totalRevisoes, totalPossivel, materias, percentual: totalPossivel > 0 ? Math.round((totalRevisoes / totalPossivel) * 100) : 0, overdue };
}
