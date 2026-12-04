CREATE TABLE IF NOT EXISTS public.tooltrack_state (
  id smallint PRIMARY KEY CHECK (id = 1),
  state_json jsonb NOT NULL,
  revision bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.tooltrack_state (id, state_json, revision)
VALUES (1, '{}'::jsonb, 0)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.tooltrack_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tooltrack_state FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.tooltrack_state TO authenticated;

DROP POLICY IF EXISTS "ToolTrack authenticated users can read state" ON public.tooltrack_state;
CREATE POLICY "ToolTrack authenticated users can read state"
ON public.tooltrack_state
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "ToolTrack authorized roles can update state" ON public.tooltrack_state;
CREATE POLICY "ToolTrack authorized roles can update state"
ON public.tooltrack_state
FOR UPDATE
TO authenticated
USING (
  auth.jwt() -> 'app_metadata' ->> 'tooltrack_role'
  IN ('admin', 'engineer', 'technician')
)
WITH CHECK (
  auth.jwt() -> 'app_metadata' ->> 'tooltrack_role'
  IN ('admin', 'engineer', 'technician')
);
