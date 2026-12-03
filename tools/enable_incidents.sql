ALTER TABLE public.config
  ADD COLUMN IF NOT EXISTS incidencias jsonb NOT NULL DEFAULT '{}'::jsonb;
