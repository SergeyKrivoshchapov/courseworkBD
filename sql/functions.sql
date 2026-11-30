BEGIN;

CREATE TABLE IF NOT EXISTS public.participant_assignment (
    participant_id bigint PRIMARY KEY REFERENCES public.participant(id) ON DELETE CASCADE,
    master_class_id bigint NOT NULL REFERENCES public.master_class(id) ON DELETE CASCADE,
    priority smallint NOT NULL CHECK (priority BETWEEN 1 AND 5),
    assigned_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.participant_consent (
    participant_id bigint PRIMARY KEY REFERENCES public.participant(id) ON DELETE CASCADE,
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

CREATE OR REPLACE VIEW public.v_master_class_statistics
WITH (security_invoker = true)
AS
SELECT
    m.id,
    m.name,
    m.event_date,
    m.event_format,
    m.max_participants,
    COUNT(p.participant_id) AS preference_count,
    COUNT(p.participant_id)
        FILTER (WHERE p.priority = 1)
        AS first_priority_count,
    ROUND(AVG(p.priority), 2) AS average_priority
FROM public.master_class m
LEFT JOIN public.participant_preference p
    ON p.master_class_id = m.id
GROUP BY m.id;

CREATE OR REPLACE VIEW public.v_dictation_results
WITH (security_invoker = true)
AS
SELECT
    id,
    CONCAT_WS(' ', last_name, first_name, middle_name)
        AS full_name,
    dictation_score,
    prize_name,
    certificate_type
FROM public.participant
WHERE dictation_score IS NOT NULL;

COMMIT;
