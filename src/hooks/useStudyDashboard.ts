import { useCallback, useEffect, useState } from "react";
import {
  createTopic,
  Flashcard,
  getDailyStudyHours,
  getOverdueRevisions,
  getStudyHoursStats,
  getStudyStats,
  getTodayRevisions,
  getUpcomingRevisions,
  loadSessions,
  loadTopics,
  loadWeekly,
  rescheduleTopicRevision,
  saveSessions,
  saveTopics,
  saveWeekly,
  StudySession,
  StudyTopic,
  Subject,
  toggleTopicRevision,
  WeeklySlot,
} from "@/lib/studyData";
import { addDaysLocal, moveToNextBusinessDay, toLocalDateStr } from "@/lib/dateUtils";

export function useStudyDashboard() {
  const [topics, setTopics] = useState<StudyTopic[]>(() => loadTopics());
  const [weekly, setWeekly] = useState<WeeklySlot[]>(() => loadWeekly());
  const [sessions, setSessions] = useState<StudySession[]>(() => loadSessions());
  const [activeStudyTopicId, setActiveStudyTopicId] = useState<string | null>(null);

  useEffect(() => saveTopics(topics), [topics]);
  useEffect(() => saveWeekly(weekly), [weekly]);
  useEffect(() => saveSessions(sessions), [sessions]);

  const todayRevisions = getTodayRevisions(topics);
  const overdueRevisions = getOverdueRevisions(topics);
  const upcomingRevisions = getUpcomingRevisions(topics);
  const stats = getStudyStats(topics);
  const hoursStats = getStudyHoursStats(sessions);
  const dailyData = getDailyStudyHours(sessions);

  const activeTopic = topics.find((t) => t.id === activeStudyTopicId) ?? null;

  const handleSessionEnd = useCallback((session: StudySession) => {
    setSessions((prev) => [...prev, session]);
  }, []);

  const handleToggleRevision = useCallback((topicId: string, idx: number) => {
    setTopics((prev) => prev.map((topic) => (topic.id === topicId ? toggleTopicRevision(topic, idx) : topic)));
  }, []);

  const handleRatingChange = useCallback((topicId: string, rating: number) => {
    setTopics((prev) => prev.map((topic) => (topic.id === topicId ? { ...topic, rating } : topic)));
  }, []);

  const handleDelete = useCallback((topicId: string) => {
    setTopics((prev) => prev.filter((topic) => topic.id !== topicId));
    setActiveStudyTopicId((prev) => (prev === topicId ? null : prev));
  }, []);

  const handleStartStudy = useCallback((topic: StudyTopic) => {
    setActiveStudyTopicId(topic.id);
  }, []);

  const handleRescheduleOverdue = useCallback((topicId: string, revisionIndex: number) => {
    setTopics((prev) =>
      prev.map((topic) => {
        if (topic.id !== topicId) return topic;

        const baseTomorrow = addDaysLocal(toLocalDateStr(new Date()), 1);
        const nextDate = topic.skipWeekendsRevisions ? moveToNextBusinessDay(baseTomorrow) : baseTomorrow;

        return rescheduleTopicRevision(topic, revisionIndex, nextDate);
      })
    );
  }, []);

  const handleAdd = useCallback((tema: string, materia: Subject, data: string, skipWeekends: boolean) => {
    setTopics((prev) => [...prev, createTopic(tema, materia, data, skipWeekends)]);
  }, []);

  const handleUpdateNotes = useCallback((topicId: string, notas: string) => {
    setTopics((prev) => prev.map((topic) => (topic.id === topicId ? { ...topic, notas } : topic)));
  }, []);

  const handleUpdateFlashcards = useCallback((topicId: string, flashcards: Flashcard[]) => {
    setTopics((prev) => prev.map((topic) => (topic.id === topicId ? { ...topic, flashcards } : topic)));
  }, []);

  const handleSaveQuizResult = useCallback((payload: { topicId: string; score: number; total: number; wrongQuestions: string[] }) => {
    const { topicId, score, total, wrongQuestions } = payload;
    const normalized = total > 0 ? score / total : 0;

    setTopics((prev) =>
      prev.map((topic) => {
        if (topic.id !== topicId) return topic;

        const nextRating = Math.max(1, Math.min(5, Math.round(normalized * 5)));
        const nextErrors = [...(topic.quizErrors ?? []), ...wrongQuestions].slice(-12);

        return {
          ...topic,
          quizAttempts: (topic.quizAttempts ?? 0) + 1,
          quizLastScore: normalized,
          quizErrors: nextErrors,
          rating: topic.rating === 0 ? nextRating : Math.round((topic.rating + nextRating) / 2),
        };
      })
    );
  }, []);

  return {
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
  };
}
