-- Run only against the Supabase project's SQL Editor.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'normativa-laboral-private',
  'normativa-laboral-private',
  FALSE,
  20971520,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Intentionally create no storage.objects policies: direct anon/authenticated
-- client access is denied by RLS. The server-side service-role key bypasses
-- Storage RLS; the app issues short-lived signed URLs after JWT authorization.
