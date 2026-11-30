BEGIN;

SET LOCAL password_encryption = 'scram-sha-256';

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('event_manager', 'manager_user'),
            ('workshop_coordinator', 'coordinator_user'),
            ('participant_registrar', 'registrar_user'),
            ('event_volunteer', 'volunteer_user'),
            ('event_teacher', 'teacher_user'),
            ('event_reader', 'reader_user'),
            ('event_administrator', 'admin_user'),
            ('event_registered', NULL),
            ('career_signup', NULL)
        ) AS v(group_name, user_name)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_roles
            WHERE rolname = r.group_name
        ) THEN
            EXECUTE format(
                'CREATE ROLE %I NOLOGIN',
                r.group_name
            );
        END IF;

        IF r.user_name IS NULL THEN
            CONTINUE;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_roles
            WHERE rolname = r.user_name
        ) THEN
            EXECUTE format(
                'CREATE ROLE %I LOGIN INHERIT',
                r.user_name
            );
        END IF;

        EXECUTE format(
            'ALTER ROLE %I LOGIN INHERIT',
            r.user_name
        );

        EXECUTE format(
            'GRANT %I TO %I',
            r.group_name,
            r.user_name
        );
    END LOOP;
END $$;

GRANT CONNECT ON DATABASE career_event_db TO
    event_manager,
    workshop_coordinator,
    participant_registrar,
    event_volunteer,
    event_teacher;

GRANT USAGE ON SCHEMA public TO
    event_manager,
    workshop_coordinator,
    participant_registrar,
    event_volunteer,
    event_teacher;

GRANT SELECT, INSERT, UPDATE, DELETE
ON ALL TABLES IN SCHEMA public
TO event_manager;

GRANT USAGE, SELECT
ON ALL SEQUENCES IN SCHEMA public
TO event_manager;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.master_class,
    public.teacher,
    public.volunteer
TO workshop_coordinator;
REVOKE DELETE ON public.teacher FROM workshop_coordinator;

GRANT SELECT ON
    public.position,
    public.structural_unit,
    public.workplace,
    public.study_group,
    public.specialty,
    public.faculty,
    public.classroom,
    public.master_class_classroom,
    public.master_class_teacher
TO workshop_coordinator;

GRANT USAGE, SELECT ON SEQUENCE
    public.master_class_id_seq,
    public.teacher_id_seq,
    public.volunteer_id_seq
TO workshop_coordinator;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.participant,
    public.educational_institution
TO participant_registrar;

GRANT SELECT ON public.city
TO participant_registrar;

GRANT USAGE, SELECT ON SEQUENCE
    public.participant_id_seq,
    public.educational_institution_id_seq
TO participant_registrar;

GRANT SELECT ON
    public.participant,
    public.master_class,
    public.teacher,
    public.educational_institution,
    public.city,
    public.classroom,
    public.master_class_classroom
TO event_volunteer, event_teacher;

GRANT SELECT ON public.v_dictation_results
TO participant_registrar, event_volunteer, event_teacher;

REVOKE EXECUTE ON FUNCTION
    public.count_first_priority(BIGINT),
    public.count_preferences(BIGINT)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
    public.count_first_priority(BIGINT),
    public.count_preferences(BIGINT)
TO event_manager;

ALTER ROLE career_signup LOGIN NOINHERIT;
GRANT CONNECT ON DATABASE career_event_db TO event_reader, event_administrator, event_registered, career_signup;
GRANT USAGE ON SCHEMA public TO event_reader, event_administrator, event_registered;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO event_reader;
REVOKE SELECT ON public.participant_consent FROM event_reader;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.participant_consent TO participant_registrar;
GRANT event_manager TO event_administrator;
GRANT SELECT ON public.master_class TO event_registered;

-- Из ЛР5: координатор может получить только агрегат первого приоритета.
ALTER FUNCTION public.count_first_priority(bigint) SECURITY DEFINER;
ALTER FUNCTION public.count_first_priority(bigint) SET search_path = pg_catalog;
GRANT EXECUTE ON FUNCTION public.count_first_priority(bigint) TO workshop_coordinator;

COMMIT;
