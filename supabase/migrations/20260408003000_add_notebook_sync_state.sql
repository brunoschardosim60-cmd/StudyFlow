CREATE TABLE public.notebook_page_state (
  page_id UUID PRIMARY KEY REFERENCES public.notebook_pages(id) ON DELETE CASCADE,
  notebook_id UUID NOT NULL REFERENCES public.notebooks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  link_payload JSONB NOT NULL DEFAULT 'null'::jsonb,
  meta_payload JSONB NOT NULL DEFAULT '{"pinned": false, "tags": []}'::jsonb,
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notebook_page_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notebook page state"
ON public.notebook_page_state FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notebook page state"
ON public.notebook_page_state FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notebook page state"
ON public.notebook_page_state FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notebook page state"
ON public.notebook_page_state FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE TABLE public.notebook_ai_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notebook_id UUID REFERENCES public.notebooks(id) ON DELETE CASCADE,
  page_id UUID REFERENCES public.notebook_pages(id) ON DELETE CASCADE,
  topic_id TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notebook_ai_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notebook ai activities"
ON public.notebook_ai_activities FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notebook ai activities"
ON public.notebook_ai_activities FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notebook ai activities"
ON public.notebook_ai_activities FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notebook ai activities"
ON public.notebook_ai_activities FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX notebook_page_state_user_notebook_idx
ON public.notebook_page_state(user_id, notebook_id);

CREATE INDEX notebook_ai_activities_user_notebook_idx
ON public.notebook_ai_activities(user_id, notebook_id, created_at DESC);
