BEGIN;

CREATE TABLE IF NOT EXISTS public.participant_assignment (
    participant_id integer PRIMARY KEY REFERENCES public.participant(id) ON DELETE CASCADE,
    master_class_id integer NOT NULL REFERENCES public.master_class(id) ON DELETE CASCADE,
    priority integer NOT NULL CHECK (priority BETWEEN 1 AND 5),
    assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.participant_consent (
    participant_id integer PRIMARY KEY REFERENCES public.participant(id) ON DELETE CASCADE,
    filename varchar(255) NOT NULL,
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 8388608)
);

CREATE OR REPLACE FUNCTION public.count_first_priority(
    p_master_class_id BIGINT
)
RETURNS BIGINT
LANGUAGE SQL
STABLE
AS $$
    SELECT COUNT(*)
    FROM public.participant_preference
    WHERE master_class_id = p_master_class_id
      AND priority = 1;
$$;

CREATE OR REPLACE FUNCTION public.count_preferences(
    p_master_class_id BIGINT
)
RETURNS BIGINT
LANGUAGE SQL
STABLE
AS $$
    SELECT COUNT(*)
    FROM public.participant_preference
    WHERE master_class_id = p_master_class_id;
$$;

COMMIT;
