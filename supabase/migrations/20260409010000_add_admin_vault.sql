ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.admin_user_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_action_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  before_state JSONB,
  after_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_user_snapshots_user_id_created_at_idx
  ON public.admin_user_snapshots(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS admin_action_logs_user_id_created_at_idx
  ON public.admin_action_logs(user_id, created_at DESC);

ALTER TABLE public.admin_user_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_action_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all profiles"
ON public.profiles FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all notebooks"
ON public.notebooks FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all notebook pages"
ON public.notebook_pages FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all notebook page state"
ON public.notebook_page_state FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all notebook ai activities"
ON public.notebook_ai_activities FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all study state"
ON public.study_state FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert all study state"
ON public.study_state FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all study state"
ON public.study_state FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all study topics"
ON public.study_topics FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert all study topics"
ON public.study_topics FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all study topics"
ON public.study_topics FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can delete all study topics"
ON public.study_topics FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all weekly slots"
ON public.weekly_slots FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert all weekly slots"
ON public.weekly_slots FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all weekly slots"
ON public.weekly_slots FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can delete all weekly slots"
ON public.weekly_slots FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all study sessions"
ON public.study_sessions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert all study sessions"
ON public.study_sessions FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all study sessions"
ON public.study_sessions FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can delete all study sessions"
ON public.study_sessions FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view all gamification profiles"
ON public.gamification_profiles FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert all gamification profiles"
ON public.gamification_profiles FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can update all gamification profiles"
ON public.gamification_profiles FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can delete all gamification profiles"
ON public.gamification_profiles FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view admin user snapshots"
ON public.admin_user_snapshots FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert admin user snapshots"
ON public.admin_user_snapshots FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can view admin action logs"
ON public.admin_action_logs FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);

CREATE POLICY "Admins can insert admin action logs"
ON public.admin_action_logs FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles admin_profile
    WHERE admin_profile.id = auth.uid()
      AND admin_profile.is_admin = TRUE
  )
);
