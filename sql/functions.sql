BEGIN;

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
