import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, CalendarDays, LayoutGrid, NotebookPen, LogOut, LogIn, Sun, Moon, CircleDot, Shield } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StudyTopic } from "@/lib/studyData";
import { DashboardHero } from "@/components/DashboardHero";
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
import { GamificationCard } from "@/components/GamificationCard";
import { FocusModeOverlay } from "@/components/FocusModeOverlay";
import { FocusMiniPlayer } from "@/components/FocusMiniPlayer";
import { SyncStatusCard } from "@/components/SyncStatusCard";
import { QuickStartChecklist } from "@/components/QuickStartChecklist";
import { StudyCoachPanel } from "@/components/StudyCoachPanel";
import { useStudyDashboard } from "@/hooks/useStudyDashboard";
import { useStudyTimer } from "@/hooks/useStudyTimer";
import { loadStringStorage } from "@/lib/storage";
import { loadAIActivities } from "@/lib/aiActivityStore";

type Tab = "revisao" | "semanal";

export default function Index() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("black");
    else setTheme("light");
  };

  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : CircleDot;
  const {
    topics,
    weekly,
    sessions,
    hydrated,
    canRestoreFromLocal,
    syncStatus,
    todayRevisions,
    overdueRevisions,
    upcomingRevisions,
    stats,
    momentum,
    hoursStats,
    dailyData,
    gamification,
    goalStatus,
    activeTopic,
    recommendedTopic,
    weakTopics,
    topicsWithoutNotes,
    topicsWithoutFlashcards,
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
    handleRestoreFromLocal,
  } = useStudyDashboard();
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "revisao";
    const savedTab = loadStringStorage("studyflow.activeTab");
    return savedTab === "semanal" ? "semanal" : "revisao";
  });
  const [notesTopic, setNotesTopic] = useState<StudyTopic | null>(null);
  const [quizTopic, setQuizTopic] = useState<StudyTopic | null>(null);
  const [addTopicOpenSignal, setAddTopicOpenSignal] = useState(0);
  const hasNotebookActivity = useMemo(
    () => loadAIActivities().some((item) => item.notebookId),
    []
  );
  const timer = useStudyTimer({
    onSessionEnd: handleSessionEnd,
    activeTopicId: activeTopic?.id ?? null,
    activeSubject: activeTopic?.materia ?? null,
  });

  const firstName = (() => {
    const profileName = profile?.display_name;
    if (typeof profileName === "string" && profileName.trim()) {
      return profileName.trim().split(" ")[0];
    }

    const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name;
    if (typeof metaName === "string" && metaName.trim()) {
      return metaName.trim().split(" ")[0];
    }

    if (user?.email) {
      return user.email.split("@")[0];
    }

    return undefined;
  })();

  const dailyGoals = [
    {
      id: "minutes" as const,
      label: "Tempo estudado",
      current: gamification.todayStudyMinutes,
      target: gamification.dailyGoals.studyMinutes,
      unit: "min",
    },
    {
      id: "revisions" as const,
      label: "Revisadas",
      current: gamification.todayRevisions,
      target: gamification.dailyGoals.revisions,
      unit: "itens",
    },
    {
      id: "quiz" as const,
      label: "Quiz",
      current: gamification.todayQuizCount,
      target: gamification.dailyGoals.quizCount,
      unit: "quiz",
    },
  ];

  const handleNotesDialogUpdate = useCallback((topicId: string, notas: string) => {
    handleUpdateNotes(topicId, notas);
    setNotesTopic((prev) => (prev && prev.id === topicId ? { ...prev, notas } : prev));
  }, [handleUpdateNotes]);

  const handleFlashcardsDialogUpdate = useCallback((topicId: string, flashcards: StudyTopic["flashcards"]) => {
    handleUpdateFlashcards(topicId, flashcards);
    setNotesTopic((prev) => (prev && prev.id === topicId ? { ...prev, flashcards } : prev));
  }, [handleUpdateFlashcards]);

  const handleStartStudyNow = useCallback((topic: StudyTopic) => {
    handleStartStudy(topic);
    timer.start();
  }, [handleStartStudy, timer]);

  useEffect(() => {
    window.localStorage.setItem("studyflow.activeTab", tab);
  }, [tab]);

  const tabs = [
    { id: "revisao" as Tab, label: "Cronograma de Revisão", icon: CalendarDays },
    { id: "semanal" as Tab, label: "Cronograma Semanal", icon: LayoutGrid },
  ];

  const handlePrimaryAction = () => {
    setTab("revisao");

    if (topics.length === 0) {
      setAddTopicOpenSignal((prev) => prev + 1);
      return;
    }

    if (recommendedTopic) {
      handleStartStudyNow(recommendedTopic);
    }
  };

  const primaryLabel = topics.length === 0
    ? "Criar primeiro tema"
    : momentum.comebackMode
      ? "Retomar pelo mais fácil"
      : "Começar agora";

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Carregando seu plano de estudos...</p>
      </div>
    );
  }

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
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={cycleTheme} aria-label="Trocar tema">
              <ThemeIcon className="w-4 h-4" />
            </Button>
            {user ? (
              <Button variant="ghost" size="icon" className="h-9 w-9" onClick={signOut}>
                <LogOut className="w-4 h-4" />
              </Button>
            ) : null}
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto basis-full sm:basis-auto" onClick={() => navigate("/notebooks")}>
            <NotebookPen className="w-4 h-4" /> Cadernos
          </Button>
          {isAdmin ? (
            <Button variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto basis-full sm:basis-auto" onClick={() => navigate("/admin")}>
              <Shield className="w-4 h-4" /> Admin
            </Button>
          ) : null}
          {!user ? (
            <Button variant="outline" size="sm" className="gap-1.5 w-full sm:w-auto basis-full sm:basis-auto" onClick={() => navigate("/auth")}>
              <LogIn className="w-4 h-4" /> Entrar
            </Button>
          ) : null}
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <DashboardHero
          firstName={firstName}
          isLoggedIn={Boolean(user)}
          streakDays={momentum.streakDays}
          weeklyProgressPercent={momentum.weeklyProgressPercent}
          weeklyCompleted={momentum.weeklyCompleted}
          weeklyTotal={momentum.weeklyTotal}
          dailyGoals={dailyGoals}
          todayMinutes={momentum.todayMinutes}
          revisionsCompletedToday={momentum.revisionsCompletedToday}
          comebackMode={momentum.comebackMode}
          onPrimaryAction={handlePrimaryAction}
          primaryLabel={primaryLabel}
        />

        <SyncStatusCard
          status={syncStatus}
          isLoggedIn={Boolean(user)}
          canRestoreFromLocal={canRestoreFromLocal}
          onRestoreFromLocal={handleRestoreFromLocal}
        />

        <QuickStartChecklist
          isLoggedIn={Boolean(user)}
          topicCount={topics.length}
          sessionCount={sessions.length}
          hasNotebookActivity={hasNotebookActivity}
          onCreateTopic={() => {
            setTab("revisao");
            setAddTopicOpenSignal((prev) => prev + 1);
          }}
          onOpenNotebooks={() => navigate("/notebooks")}
          onStartStudy={() => {
            if (recommendedTopic) {
              handleStartStudyNow(recommendedTopic);
              return;
            }
            setTab("revisao");
            setAddTopicOpenSignal((prev) => prev + 1);
          }}
        />

        {/* Motivational quote */}
        <MotivationalQuote />

        {/* Timer + Hours */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          <StudyTimer
            running={timer.running}
            formattedTime={timer.formattedTime}
            onStart={timer.start}
            onPause={timer.pause}
            onResume={timer.resume}
            onStop={timer.stop}
            activeTopicName={activeTopic?.tema}
          />
          <StudyHoursCards {...hoursStats} sessions={sessions} />
        </div>

        <GamificationCard
          streak={gamification.streak}
          xp={gamification.xp}
          level={gamification.level}
          todayStudyMinutes={gamification.todayStudyMinutes}
          todayRevisions={gamification.todayRevisions}
          todayQuizCount={gamification.todayQuizCount}
          goals={gamification.dailyGoals}
        />

        <div className="flex flex-wrap gap-2">
          <Badge variant={goalStatus.studyMinutes ? "secondary" : "outline"}>
            Tempo estudado {goalStatus.studyMinutes ? "concluído" : "em andamento"}
          </Badge>
          <Badge variant={goalStatus.revisions ? "secondary" : "outline"}>
            Revisadas {goalStatus.revisions ? "concluído" : "em andamento"}
          </Badge>
          <Badge variant={goalStatus.quizCount ? "secondary" : "outline"}>
            Quiz {goalStatus.quizCount ? "concluído" : "em andamento"}
          </Badge>
        </div>

        <StudyCoachPanel
          weakTopics={weakTopics}
          missingNotesTopics={topicsWithoutNotes}
          missingFlashcardsTopics={topicsWithoutFlashcards}
          onStartStudy={handleStartStudyNow}
          onOpenNotes={setNotesTopic}
          onOpenQuiz={setQuizTopic}
        />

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
              <AddTopicForm onAdd={handleAdd} openSignal={addTopicOpenSignal} />
              <RevisionTable
                topics={topics}
                onToggleRevision={handleToggleRevision}
                onRatingChange={handleRatingChange}
                onDelete={handleDelete}
                onOpenNotes={setNotesTopic}
                onOpenQuiz={setQuizTopic}
                onStartStudy={handleStartStudyNow}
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

      <FocusModeOverlay
        isOpen={timer.isFocusModeOpen}
        onClose={timer.closeFocusMode}
        formattedTime={timer.formattedTime}
        elapsed={timer.elapsed}
        topicName={activeTopic?.tema}
        subjectName={activeTopic?.materia}
        running={timer.running}
        onPause={timer.pause}
        onResume={timer.resume}
        onStop={timer.stop}
        selectedSound={timer.selectedSound}
        setSelectedSound={timer.setSelectedSound}
        volume={timer.volume}
        setVolume={timer.setVolume}
      />

      <FocusMiniPlayer
        visible={!timer.isFocusModeOpen && (timer.running || timer.elapsed > 0)}
        formattedTime={timer.formattedTime}
        topicName={activeTopic?.tema}
        running={timer.running}
        onOpen={timer.openFocusMode}
      />
    </div>
  );
}
