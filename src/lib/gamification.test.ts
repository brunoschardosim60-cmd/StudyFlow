import { describe, expect, it } from "vitest";
import {
  getDefaultGamificationState,
  registerQuiz,
  registerRevision,
  registerStudySession,
} from "@/lib/gamification";

describe("gamification", () => {
  it("acumula XP por ação com regras base", () => {
    const base = getDefaultGamificationState();

    const afterSession = registerStudySession(base, 25 * 60 * 1000);
    const afterRevision = registerRevision(afterSession);
    const afterQuiz = registerQuiz(afterRevision);

    expect(afterSession.xp).toBe(10);
    expect(afterRevision.xp).toBe(15);
    expect(afterQuiz.xp).toBe(30);
  });

  it("concede bônus ao concluir metas diárias", () => {
    const base = {
      ...getDefaultGamificationState(),
      todayStudyMinutes: 29,
      todayRevisions: 4,
      todayQuizCount: 0,
    };

    const afterSession = registerStudySession(base, 60 * 1000);
    const afterRevision = registerRevision(afterSession);
    const afterQuiz = registerQuiz(afterRevision);

    // 10 + 5 + 15 + 20 de bônus ao fechar todas as metas do dia
    expect(afterQuiz.xp - base.xp).toBe(50);
  });
});
