import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, CalendarDays, LayoutGrid, NotebookPen, LogOut, LogIn } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { StudyTopic } from "@/lib/studyData";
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
import { useStudyDashboard } from "@/hooks/useStudyDashboard";

type Tab = "revisao" | "semanal";

export default function Index() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const {
    topics,
    weekly,
    sessions,
    todayRevisions,
    overdueRevisions,
    upcomingRevisions,
    stats,
    hoursStats,
    dailyData,
    activeTopic,
    setWeekly,
    handleSessionEnd,
    handleToggleRevision,
    handleRatingChange,
    handleDelete,
    handleStartStudy,
    handleRescheduleOverdue,
    handleAdd,
    handleUpdateNotes,
    handleUpdateFlashcards,
    handleSaveQuizResult,
  } = useStudyDashboard();
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "revisao";
    const savedTab = window.localStorage.getItem("studyflow.activeTab");
    return savedTab === "semanal" ? "semanal" : "revisao";
  });
  const [notesTopic, setNotesTopic] = useState<StudyTopic | null>(null);
  const [quizTopic, setQuizTopic] = useState<StudyTopic | null>(null);

  const handleNotesDialogUpdate = useCallback((topicId: string, notas: string) => {
    handleUpdateNotes(topicId, notas);
    setNotesTopic((prev) => (prev && prev.id === topicId ? { ...prev, notas } : prev));
  }, [handleUpdateNotes]);

  const handleFlashcardsDialogUpdate = useCallback((topicId: string, flashcards: StudyTopic["flashcards"]) => {
    handleUpdateFlashcards(topicId, flashcards);
    setNotesTopic((prev) => (prev && prev.id === topicId ? { ...prev, flashcards } : prev));
  }, [handleUpdateFlashcards]);

  useEffect(() => {
    window.localStorage.setItem("studyflow.activeTab", tab);
  }, [tab]);

  const tabs = [
    { id: "revisao" as Tab, label: "Cronograma de Revisão", icon: CalendarDays },
    { id: "semanal" as Tab, label: "Cronograma Semanal", icon: LayoutGrid },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container max-w-7xl mx-auto px-3 sm:px-4 py-3 flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-[160px]">
            <h1 className="font-heading font-bold text-lg sm:text-xl">StudyFlow</h1>
            <p className="text-xs text-muted-foreground">Seu plano de estudos inteligente</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto" onClick={() => navigate("/notebooks")}>
            <NotebookPen className="w-4 h-4" /> Cadernos
          </Button>
          {user ? (
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={signOut}>
              <LogOut className="w-4 h-4" />
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto" onClick={() => navigate("/auth")}>
              <LogIn className="w-4 h-4" /> Entrar
            </Button>
          )}
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Motivational quote */}
        <MotivationalQuote />

        {/* Timer + Hours */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          <StudyTimer
            onSessionEnd={handleSessionEnd}
            activeTopicId={activeTopic?.id}
            activeSubject={activeTopic?.materia}
          />
          <StudyHoursCards {...hoursStats} sessions={sessions} />
        </div>

        {/* Stats */}
        <StatsCards {...stats} />

        {/* Overdue revisions */}
        <OverdueRevisions
          revisions={overdueRevisions}
          onComplete={handleToggleRevision}
          onReschedule={handleRescheduleOverdue}
        />

        {/* Today's revisions */}
        <TodayRevisions revisions={todayRevisions} onComplete={handleToggleRevision} />

        {/* Weekly summary + upcoming */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          <WeeklyRevisionSummary topics={topics} />
          <UpcomingRevisions revisions={upcomingRevisions} />
        </div>

        {/* Tabs */}
        <div className="overflow-x-auto">
          <div className="flex gap-1 bg-muted rounded-xl p-1 w-max min-w-full sm:min-w-0 sm:w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap
                ${tab === t.id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
          </div>
        </div>

        {/* Content */}
        <div
          key={tab}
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
                onStartStudy={handleStartStudy}
              />
            </div>
          ) : (
            <WeeklySchedule slots={weekly} onChange={setWeekly} />
          )}
        </div>
      </main>

      {/* Dialogs */}
      <TopicNotesDialog
        topic={notesTopic}
        open={!!notesTopic}
        onClose={() => setNotesTopic(null)}
        onUpdateNotes={handleNotesDialogUpdate}
        onUpdateFlashcards={handleFlashcardsDialogUpdate}
      />
      <QuizDialog
        topic={quizTopic}
        open={!!quizTopic}
        onClose={() => setQuizTopic(null)}
        onSaveResult={handleSaveQuizResult}
      />
    </div>
  );
}