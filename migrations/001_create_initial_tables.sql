
-- 1. Registra cada arquivo CSV importado
CREATE TABLE IF NOT EXISTS public.imports (
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
file_name TEXT NOT NULL,
status TEXT NOT NULL DEFAULT 'processing'
CHECK (status IN ('processing', 'completed', 'failed')),
total_records INTEGER NOT NULL DEFAULT 0
CHECK (total_records >= 0),
valid_records INTEGER NOT NULL DEFAULT 0
CHECK (valid_records >= 0),
rejected_records INTEGER NOT NULL DEFAULT 0
CHECK (rejected_records >= 0),
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Armazena as linhas válidas do histórico
CREATE TABLE IF NOT EXISTS public.viewing_history (
id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
import_id UUID NOT NULL
REFERENCES public.imports(id) ON DELETE CASCADE,
original_title TEXT NOT NULL,
normalized_title TEXT NOT NULL,
content_type TEXT NOT NULL DEFAULT 'unknown'
CHECK (content_type IN ('series_episode', 'movie', 'unknown')),
season_number INTEGER
CHECK (season_number IS NULL OR season_number > 0),
watched_at DATE NOT NULL
);

-- Índices para acelerar filtros e agrupamentos
CREATE INDEX IF NOT EXISTS idx_viewing_history_import_id
ON public.viewing_history(import_id);
CREATE INDEX IF NOT EXISTS idx_viewing_history_watched_at
ON public.viewing_history(watched_at);
CREATE INDEX IF NOT EXISTS idx_viewing_history_normalized_title
ON public.viewing_history(normalized_title);
