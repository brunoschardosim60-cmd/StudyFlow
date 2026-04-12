import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import {
  ALL_SUBJECTS,
  createTopic,
  type StudyStateSnapshot,
  type StudyTopic,
  type Subject,
} from "@/lib/studyData";
import { getDefaultGamificationState, registerStudySession, type GamificationState } from "@/lib/gamification";
import { loadGamificationForUser, saveGamificationForUser } from "@/lib/gamificationStore";
import { loadRemoteStudyState, saveRemoteStudyState } from "@/lib/studyStateStore";
import { toLocalDateStr } from "@/lib/dateUtils";

type Profile = Tables<"profiles">;
type SnapshotRow = Tables<"admin_user_snapshots">;

export interface AdminUserCard {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  updatedAt: string;
  notebooksCount: number;
  topicsCount: number;
  totalHours: number;
  subjects: string[];
}

export interface AdminUserWorkspace {
  profile: Profile;
  state: StudyStateSnapshot;
  gamification: GamificationState;
  notebooksCount: number;
}

interface AdminSnapshotPayload {
  profile: {
    displayName: string;
    avatarUrl: string | null;
    isAdmin: boolean;
  };
  state: StudyStateSnapshot;
  gamification: GamificationState;
}

function toSummary(state: StudyStateSnapshot, gamification: GamificationState) {
  const totalHours = Math.round(
    (state.sessions.reduce((sum, session) => sum + session.durationMs, 0) / 3_600_000) * 10
  ) / 10;

  return {
    topicsCount: state.topics.length,
    sessionsCount: state.sessions.length,
    totalHours,
    subjects: Array.from(new Set(state.topics.map((topic) => topic.materia))).sort(),
    streak: gamification.streak,
    xp: gamification.xp,
  };
}

function toSnapshotJson(payload: AdminSnapshotPayload): Json {
  return payload as unknown as Json;
}

function fromSnapshotJson(snapshot: Json): AdminSnapshotPayload | null {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return null;
  const record = snapshot as Record<string, unknown>;
  if (!record.profile || !record.state || !record.gamification) return null;
  return snapshot as unknown as AdminSnapshotPayload;
}

async function countNotebooksByUser(): Promise<Map<string, number>> {
  const { data, error } = await supabase.from("notebooks").select("id, user_id");
  if (error) {
    console.error("Erro ao carregar contagem de cadernos no admin:", error);
    return new Map();
  }

  return (data ?? []).reduce((acc, notebook) => {
    acc.set(notebook.user_id, (acc.get(notebook.user_id) ?? 0) + 1);
    return acc;
  }, new Map<string, number>());
}

export async function listAdminUsers(): Promise<AdminUserCard[]> {
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) throw error;

  const notebookCounts = await countNotebooksByUser();
  const cards = await Promise.all(
    (profiles ?? []).map(async (profile) => {
      const state = (await loadRemoteStudyState(profile.id)) ?? { topics: [], weekly: [], sessions: [] };
      const totalHours = Math.round(
        (state.sessions.reduce((sum, session) => sum + session.durationMs, 0) / 3_600_000) * 10
      ) / 10;

      return {
        id: profile.id,
        displayName: profile.display_name,
        avatarUrl: profile.avatar_url,
        isAdmin: profile.is_admin,
        updatedAt: profile.updated_at,
        notebooksCount: notebookCounts.get(profile.id) ?? 0,
        topicsCount: state.topics.length,
        totalHours,
        subjects: Array.from(new Set(state.topics.map((topic) => topic.materia))).sort(),
      } satisfies AdminUserCard;
    })
  );

  return cards;
}

export async function loadAdminUserWorkspace(userId: string): Promise<AdminUserWorkspace> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) throw error;

  const [state, gamification, notebookCounts] = await Promise.all([
    loadRemoteStudyState(userId),
    loadGamificationForUser(userId).catch(() => getDefaultGamificationState()),
    countNotebooksByUser(),
  ]);

  return {
    profile,
    state: state ?? { topics: [], weekly: [], sessions: [] },
    gamification,
    notebooksCount: notebookCounts.get(userId) ?? 0,
  };
}

export async function listAdminSnapshots(userId: string): Promise<SnapshotRow[]> {
  const { data, error } = await supabase
    .from("admin_user_snapshots")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;
  return data ?? [];
}

export async function createAdminSnapshot(userId: string, adminId: string, reason: string): Promise<void> {
  const workspace = await loadAdminUserWorkspace(userId);
  const { error } = await supabase.from("admin_user_snapshots").insert({
    user_id: userId,
    created_by: adminId,
    reason,
    snapshot: toSnapshotJson({
      profile: {
        displayName: workspace.profile.display_name,
        avatarUrl: workspace.profile.avatar_url,
        isAdmin: workspace.profile.is_admin,
      },
      state: workspace.state,
      gamification: workspace.gamification,
    }),
  });

  if (error) throw error;
}

async function logAdminAction(
  userId: string,
  adminId: string,
  actionType: string,
  note: string,
  beforeState: Json,
  afterState: Json
) {
  const { error } = await supabase.from("admin_action_logs").insert({
    user_id: userId,
    admin_id: adminId,
    action_type: actionType,
    note,
    before_state: beforeState,
    after_state: afterState,
  });

  if (error) throw error;
}

export async function updateAdminUserProfile(userId: string, adminId: string, displayName: string): Promise<void> {
  const workspace = await loadAdminUserWorkspace(userId);
  const beforeSummary = toSummary(workspace.state, workspace.gamification);

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);

  if (error) throw error;

  await logAdminAction(
    userId,
    adminId,
    "update_profile",
    `Display name ajustado para ${displayName}`,
    beforeSummary as Json,
    beforeSummary as Json
  );
}

export async function addAdminStudyHours(
  userId: string,
  adminId: string,
  hours: number,
  subject: Subject | null,
  note: string
): Promise<void> {
  const workspace = await loadAdminUserWorkspace(userId);
  const beforeSummary = toSummary(workspace.state, workspace.gamification);
  const durationMs = Math.max(0, Math.round(hours * 3_600_000));

  if (durationMs <= 0) return;

  const nextState: StudyStateSnapshot = {
    ...workspace.state,
    sessions: [
      ...workspace.state.sessions,
      {
        id: crypto.randomUUID(),
        topicId: null,
        subject,
        start: new Date().toISOString(),
        end: new Date().toISOString(),
        durationMs,
      },
    ],
  };

  await createAdminSnapshot(userId, adminId, `Backup antes do ajuste de horas: ${note || `${hours}h`}`);
  await saveRemoteStudyState(userId, nextState);
  await saveGamificationForUser(userId, registerStudySession(workspace.gamification, durationMs));

  const afterSummary = toSummary(nextState, registerStudySession(workspace.gamification, durationMs));
  await logAdminAction(
    userId,
    adminId,
    "add_hours",
    note || `Adicionadas ${hours}h manualmente`,
    beforeSummary as Json,
    afterSummary as Json
  );
}

export async function addAdminTopic(
  userId: string,
  adminId: string,
  tema: string,
  materia: Subject,
  notas: string
): Promise<void> {
  const workspace = await loadAdminUserWorkspace(userId);
  const beforeSummary = toSummary(workspace.state, workspace.gamification);
  const topic = createTopic(tema, materia, toLocalDateStr(new Date()));
  const nextTopic: StudyTopic = {
    ...topic,
    notas,
  };
  const nextState: StudyStateSnapshot = {
    ...workspace.state,
    topics: [...workspace.state.topics, nextTopic],
  };

  await createAdminSnapshot(userId, adminId, `Backup antes de adicionar tema: ${tema}`);
  await saveRemoteStudyState(userId, nextState);

  const afterSummary = toSummary(nextState, workspace.gamification);
  await logAdminAction(
    userId,
    adminId,
    "add_topic",
    `Tema criado manualmente: ${tema}`,
    beforeSummary as Json,
    afterSummary as Json
  );
}

export async function restoreAdminSnapshot(snapshotId: string, adminId: string): Promise<void> {
  const { data, error } = await supabase
    .from("admin_user_snapshots")
    .select("*")
    .eq("id", snapshotId)
    .single();

  if (error) throw error;

  const payload = fromSnapshotJson(data.snapshot);
  if (!payload) {
    throw new Error("Snapshot invalido para restauracao.");
  }

  const currentWorkspace = await loadAdminUserWorkspace(data.user_id);
  const beforeSummary = toSummary(currentWorkspace.state, currentWorkspace.gamification);

  await saveRemoteStudyState(data.user_id, payload.state);
  await saveGamificationForUser(data.user_id, payload.gamification);
  await supabase
    .from("profiles")
    .update({
      display_name: payload.profile.displayName,
      avatar_url: payload.profile.avatarUrl,
      is_admin: payload.profile.isAdmin,
      updated_at: new Date().toISOString(),
    })
    .eq("id", data.user_id);

  const afterSummary = toSummary(payload.state, payload.gamification);
  await logAdminAction(
    data.user_id,
    adminId,
    "restore_snapshot",
    `Estado restaurado a partir do snapshot ${snapshotId}`,
    beforeSummary as Json,
    afterSummary as Json
  );
}

export function getAdminSubjects() {
  return ALL_SUBJECTS;
}
