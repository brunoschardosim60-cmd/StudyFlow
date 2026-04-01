import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { BookOpen, CalendarDays, LayoutGrid, NotebookPen, LogOut, LogIn } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  loadTopics, saveTopics, loadWeekly, saveWeekly,
  createTopic, getTodayRevisions, getStudyStats,
  getOverdueRevisions, getUpcomingRevisions,
  StudyTopic, WeeklySlot, Subject, Flashcard,
  StudySession, loadSessions, saveSessions, getStudyHoursStats, getDailyStudyHours,
} from "@/lib/studyData";
import { StatsCards } from "@/components/StatsCards";
import { TodayRevisions } from "@/components/TodayRevisions";
import { OverdueRevisions } from "@/components/OverdueRevisions";
import { UpcomingRevisions } from "@/components/UpcomingRevisions";
import { WeeklyRevisionSummary } from "@/components/WeeklyRevisionSummary";
import { RevisionTable } from "@/components/RevisionTable";
import { AddTopicForm } from "@/components/AddTopicForm";
import { WeeklySchedule } from "@/components/WeeklySchedule";
import { TopicNotesDialog } from "@/components/TopicNotesDialog";
import { QuizDialog } from "@/components/QuizDialog";
import { StudyTimer } from "@/components/StudyTimer";
import { StudyHoursCards } from "@/components/StudyHoursCards";
import { MotivationalQuote } from "@/components/MotivationalQuote";

type Tab = "revisao" | "semanal";

export default function Index() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [topics, setTopics] = useState<StudyTopic[]>(() => loadTopics());
  const [weekly, setWeekly] = useState<WeeklySlot[]>(() => loadWeekly());
  const [sessions, setSessions] = useState<StudySession[]>(() => loadSessions());
  const [tab, setTab] = useState<Tab>("revisao");
  const [notesTopic, setNotesTopic] = useState<StudyTopic | null>(null);
  const [quizTopic, setQuizTopic] = useState<StudyTopic | null>(null);

  useEffect(() => saveTopics(topics), [topics]);
  useEffect(() => saveWeekly(weekly), [weekly]);
  useEffect(() => saveSessions(sessions), [sessions]);

  const todayRevisions = getTodayRevisions(topics);
  const overdueRevisions = getOverdueRevisions(topics);
  const upcomingRevisions = getUpcomingRevisions(topics);
  const stats = getStudyStats(topics);
  const hoursStats = getStudyHoursStats(sessions);
  const dailyData = getDailyStudyHours(sessions);

  const handleSessionEnd = useCallback((session: StudySession) => {
    setSessions((prev) => [...prev, session]);
  }, []);

  const handleToggleRevision = useCallback((topicId: string, idx: number) => {
    setTopics((prev) =>
      prev.map((t) =>
        t.id === topicId
          ? { ...t, concluidas: t.concluidas.map((c, i) => (i === idx ? !c : c)) }
          : t
      )
    );
  }, []);

  const handleRatingChange = useCallback((topicId: string, rating: number) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === topicId ? { ...t, rating } : t))
    );
  }, []);

  const handleDelete = useCallback((topicId: string) => {
    setTopics((prev) => prev.filter((t) => t.id !== topicId));
  }, []);

  const handleAdd = useCallback((tema: string, materia: Subject, data: string) => {
    setTopics((prev) => [...prev, createTopic(tema, materia, data)]);
  }, []);

  const handleUpdateNotes = useCallback((topicId: string, notas: string) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === topicId ? { ...t, notas } : t))
    );
    setNotesTopic((prev) => prev && prev.id === topicId ? { ...prev, notas } : prev);
  }, []);

  const handleUpdateFlashcards = useCallback((topicId: string, flashcards: Flashcard[]) => {
    setTopics((prev) =>
      prev.map((t) => (t.id === topicId ? { ...t, flashcards } : t))
    );
    setNotesTopic((prev) => prev && prev.id === topicId ? { ...prev, flashcards } : prev);
  }, []);

  const tabs = [
    { id: "revisao" as Tab, label: "Cronograma de Revisão", icon: CalendarDays },
    { id: "semanal" as Tab, label: "Cronograma Semanal", icon: LayoutGrid },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex-1">
            <h1 className="font-heading font-bold text-xl">StudyFlow</h1>
            <p className="text-xs text-muted-foreground">Seu plano de estudos inteligente</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/notebooks")}>
            <NotebookPen className="w-4 h-4" /> Cadernos
          </Button>
          {user ? (
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={signOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/auth")}>
              <LogIn className="w-4 h-4" /> Entrar
            </Button>
          )}
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Motivational quote */}
        <MotivationalQuote />

        {/* Timer + Hours */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <StudyTimer onSessionEnd={handleSessionEnd} />
          <StudyHoursCards {...hoursStats} sessions={sessions} />
        </div>

        {/* Stats */}
        <StatsCards {...stats} />

        {/* Overdue revisions */}
        <OverdueRevisions revisions={overdueRevisions} onComplete={handleToggleRevision} />

        {/* Today's revisions */}
        <TodayRevisions revisions={todayRevisions} onComplete={handleToggleRevision} />

        {/* Weekly summary + upcoming */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <WeeklyRevisionSummary topics={topics} />
          <UpcomingRevisions revisions={upcomingRevisions} />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted rounded-xl p-1 w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                ${tab === t.id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {tab === "revisao" ? (
            <div className="space-y-4">
              <AddTopicForm onAdd={handleAdd} />
              <RevisionTable
                topics={topics}
                onToggleRevision={handleToggleRevision}
                onRatingChange={handleRatingChange}
                onDelete={handleDelete}
                onOpenNotes={setNotesTopic}
                onOpenQuiz={setQuizTopic}
              />
            </div>
          ) : (
            <WeeklySchedule slots={weekly} onChange={setWeekly} />
          )}
        </motion.div>
      </main>

      {/* Dialogs */}
      <TopicNotesDialog
        topic={notesTopic}
        open={!!notesTopic}
        onClose={() => setNotesTopic(null)}
        onUpdateNotes={handleUpdateNotes}
        onUpdateFlashcards={handleUpdateFlashcards}
      />
      <QuizDialog
        topic={quizTopic}
        open={!!quizTopic}
        onClose={() => setQuizTopic(null)}
      />
    </div>
  );
}