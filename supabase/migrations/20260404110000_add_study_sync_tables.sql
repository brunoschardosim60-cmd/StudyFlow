CREATE TABLE public.study_topics (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tema TEXT NOT NULL,
  materia TEXT NOT NULL,
  study_date DATE NOT NULL,
  skip_weekends_revisions BOOLEAN NOT NULL DEFAULT false,
  revisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating INTEGER NOT NULL DEFAULT 0,
  notas TEXT NOT NULL DEFAULT '',
  flashcards JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_attempts INTEGER NOT NULL DEFAULT 0,
  quiz_last_score DOUBLE PRECISION,
  quiz_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.weekly_slots (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  horario TEXT NOT NULL,
  dia INTEGER NOT NULL,
  materia TEXT,
  descricao TEXT NOT NULL DEFAULT '',
  concluido BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.study_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id UUID,
  subject TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ,
  duration_ms BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.gamification_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.study_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamification_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own study topics"
ON public.study_topics FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own study topics"
ON public.study_topics FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own study topics"
ON public.study_topics FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own study topics"
ON public.study_topics FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own weekly slots"
ON public.weekly_slots FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own weekly slots"
ON public.weekly_slots FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own weekly slots"
ON public.weekly_slots FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own weekly slots"
ON public.weekly_slots FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own study sessions"
ON public.study_sessions FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own study sessions"
ON public.study_sessions FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own study sessions"
ON public.study_sessions FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own study sessions"
ON public.study_sessions FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view own gamification profile"
ON public.gamification_profiles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own gamification profile"
ON public.gamification_profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own gamification profile"
ON public.gamification_profiles FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own gamification profile"
ON public.gamification_profiles FOR DELETE TO authenticated
USING (auth.uid() = user_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'study_state'
  ) THEN
    INSERT INTO public.study_topics (
      id, user_id, tema, materia, study_date, skip_weekends_revisions, revisions, rating, notas, flashcards, quiz_attempts, quiz_last_score, quiz_errors
    )
    SELECT
      COALESCE((topic->>'id')::uuid, gen_random_uuid()),
      s.user_id,
      COALESCE(topic->>'tema', 'Tema'),
      COALESCE(topic->>'materia', 'Matemática'),
      COALESCE((topic->>'studyDate')::date, (topic->>'dataEstudo')::date, current_date),
      COALESCE((topic->>'skipWeekendsRevisions')::boolean, false),
      COALESCE(topic->'revisions', '[]'::jsonb),
      COALESCE((topic->>'rating')::integer, 0),
      COALESCE(topic->>'notas', ''),
      COALESCE(topic->'flashcards', '[]'::jsonb),
      COALESCE((topic->>'quizAttempts')::integer, 0),
      NULLIF(topic->>'quizLastScore', '')::double precision,
      COALESCE(topic->'quizErrors', '[]'::jsonb)
    FROM public.study_state s,
    LATERAL jsonb_array_elements(COALESCE(s.topics, '[]'::jsonb)) AS topic
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.weekly_slots (
      id, user_id, horario, dia, materia, descricao, concluido
    )
    SELECT
      COALESCE((slot->>'id')::uuid, gen_random_uuid()),
      s.user_id,
      COALESCE(slot->>'horario', '07:00'),
      COALESCE((slot->>'dia')::integer, 0),
      NULLIF(slot->>'materia', ''),
      COALESCE(slot->>'descricao', ''),
      COALESCE((slot->>'concluido')::boolean, false)
    FROM public.study_state s,
    LATERAL jsonb_array_elements(COALESCE(s.weekly_slots, '[]'::jsonb)) AS slot
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.study_sessions (
      id, user_id, topic_id, subject, start_at, end_at, duration_ms
    )
    SELECT
      COALESCE((session->>'id')::uuid, gen_random_uuid()),
      s.user_id,
      NULLIF(session->>'topicId', '')::uuid,
      NULLIF(session->>'subject', ''),
      COALESCE((session->>'start')::timestamptz, now()),
      NULLIF(session->>'end', '')::timestamptz,
      COALESCE((session->>'durationMs')::bigint, 0)
    FROM public.study_state s,
    LATERAL jsonb_array_elements(COALESCE(s.sessions, '[]'::jsonb)) AS session
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;