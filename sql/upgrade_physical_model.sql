-- Update a CareerEvent database created before the physical model was applied.
-- PostgreSQL rolls back all changes when a legacy value does not fit the model.
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('career_event_physical_model'));
SELECT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.city'::regclass AND attname = 'id'
      AND attidentity <> ''
) AS migrate \gset

\if :migrate
LOCK TABLE public.academic_degree, public.city, public.classroom, public.educational_institution,
    public.faculty, public.master_class, public.master_class_classroom, public.master_class_teacher,
    public.master_class_volunteer, public.participant, public.participant_assignment,
    public.participant_consent, public.participant_preference, public.position, public.specialty,
    public.structural_unit, public.study_group, public.teacher, public.teacher_academic_degree,
    public.volunteer, public.workplace IN ACCESS EXCLUSIVE MODE;

\ir types.sql

DROP VIEW public.v_master_class_statistics, public.v_dictation_results;
ALTER TABLE public.participant
    DROP CONSTRAINT participant_school_grade_check,
    DROP CONSTRAINT participant_participation_format_check,
    DROP CONSTRAINT participant_certificate_type_check,
    DROP CONSTRAINT participant_dictation_score_check;
ALTER TABLE public.master_class
    DROP CONSTRAINT master_class_event_format_check,
    DROP CONSTRAINT master_class_check;

-- Retain the original referential actions and constraint names.
CREATE TEMP TABLE career_foreign_keys ON COMMIT DROP AS
SELECT conrelid::regclass AS relation, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f' AND conrelid IN (
    'public.participant'::regclass, 'public.master_class'::regclass, 'public.teacher'::regclass,
    'public.volunteer'::regclass, 'public.participant_preference'::regclass, 'public.master_class_classroom'::regclass,
    'public.master_class_teacher'::regclass, 'public.teacher_academic_degree'::regclass, 'public.master_class_volunteer'::regclass,
    'public.participant_assignment'::regclass, 'public.participant_consent'::regclass
);
SELECT format('ALTER TABLE %s DROP CONSTRAINT %I', relation, conname)
FROM career_foreign_keys
\gexec

-- Preserve the next issued number when replacing identity sequences.
DO $$
DECLARE
    item record;
    sequence_name text;
    previous_value bigint;
    previous_called boolean;
BEGIN
    FOR item IN
        SELECT c.relname
        FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
        WHERE c.relnamespace = 'public'::regnamespace
          AND c.relname IN (
            'city', 'educational_institution', 'classroom', 'position',
            'structural_unit', 'workplace', 'academic_degree', 'study_group',
            'specialty', 'faculty', 'participant', 'master_class',
            'teacher', 'volunteer'
          )
          AND a.attname = 'id' AND a.attidentity <> ''
    LOOP
        sequence_name := item.relname || '_id_seq';
        EXECUTE format('SELECT last_value, is_called FROM public.%I', sequence_name)
            INTO previous_value, previous_called;
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN id DROP IDENTITY, ALTER COLUMN id TYPE integer', item.relname);
        EXECUTE format('CREATE SEQUENCE public.%I AS integer OWNED BY public.%I.id', sequence_name, item.relname);
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN id SET DEFAULT nextval(%L)', item.relname, 'public.' || sequence_name);
        PERFORM setval(('public.' || sequence_name)::regclass, previous_value, previous_called);
    END LOOP;
END
$$;

-- The three legacy teaching-room labels identify the numbered rooms 501–503.
ALTER TABLE public.classroom ALTER COLUMN room_number TYPE integer USING (
    CASE room_number
        WHEN 'Ауд. ИТ-1' THEN 501
        WHEN 'Ауд. ИТ-2' THEN 502
        WHEN 'Ауд. ИТ-3' THEN 503
        ELSE room_number::integer
    END
);

-- Reject oversize values before narrowing VARCHAR columns.
DO $$
DECLARE
    target record;
    oversize boolean;
BEGIN
    FOR target IN SELECT * FROM (VALUES
        ('city', 'name', 25),
        ('educational_institution', 'name', 50),
        ('position', 'name', 50),
        ('structural_unit', 'name', 50),
        ('workplace', 'organization_name', 50),
        ('study_group', 'name', 10),
        ('specialty', 'name', 50),
        ('faculty', 'name', 50),
        ('participant', 'last_name', 25),
        ('participant', 'first_name', 25),
        ('participant', 'middle_name', 25),
        ('participant', 'email', 50),
        ('participant', 'phone', 12),
        ('participant', 'consent_url', 50),
        ('participant', 'prize_name', 50),
        ('master_class', 'name', 50),
        ('master_class', 'description', 200),
        ('master_class', 'stream_url', 50),
        ('teacher', 'last_name', 25),
        ('teacher', 'first_name', 25),
        ('teacher', 'middle_name', 25),
        ('volunteer', 'last_name', 25),
        ('volunteer', 'first_name', 25),
        ('volunteer', 'middle_name', 25)
    ) AS limits(relation, field, max_length)
    LOOP
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE length(%I) > $1)',
            target.relation, target.field) INTO oversize USING target.max_length;
        IF oversize THEN
            RAISE EXCEPTION 'Поле %.% содержит значение длиннее % символов',
                target.relation, target.field, target.max_length;
        END IF;
    END LOOP;
END
$$;

ALTER TABLE public.city
    ALTER COLUMN name TYPE VARCHAR(25);

ALTER TABLE public.educational_institution
    ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE public.position
    ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE public.structural_unit
    ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE public.workplace
    ALTER COLUMN organization_type TYPE organization_type_value USING organization_type::text::public.organization_type_value,
    ALTER COLUMN organization_name TYPE VARCHAR(50);

ALTER TABLE public.academic_degree
    ALTER COLUMN name TYPE degree_name_value
        USING replace(name, 'физико-математических наук', 'физ.-мат. наук')::public.degree_name_value;

ALTER TABLE public.study_group
    ALTER COLUMN name TYPE VARCHAR(10);

ALTER TABLE public.specialty
    ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE public.faculty
    ALTER COLUMN name TYPE VARCHAR(50);

ALTER TABLE public.participant
    ALTER COLUMN educational_institution_id TYPE INTEGER,
    ALTER COLUMN city_id TYPE INTEGER,
    ALTER COLUMN last_name TYPE VARCHAR(25),
    ALTER COLUMN first_name TYPE VARCHAR(25),
    ALTER COLUMN middle_name TYPE VARCHAR(25),
    ALTER COLUMN school_grade TYPE school_grade_value USING school_grade::text::public.school_grade_value,
    ALTER COLUMN email TYPE VARCHAR(50),
    ALTER COLUMN phone TYPE VARCHAR(12),
    ALTER COLUMN participation_format TYPE participation_format_value USING participation_format::text::public.participation_format_value,
    ALTER COLUMN consent_url TYPE VARCHAR(50),
    ALTER COLUMN dictation_score TYPE DOUBLE PRECISION,
    ALTER COLUMN prize_name TYPE VARCHAR(50),
    ALTER COLUMN certificate_type TYPE certificate_type_value
        USING certificate_type::text::public.certificate_type_value;

ALTER TABLE public.master_class
    ALTER COLUMN name TYPE VARCHAR(50),
    ALTER COLUMN description TYPE VARCHAR(200),
    ALTER COLUMN target_age TYPE INTEGER,
    ALTER COLUMN event_format TYPE event_format_value USING event_format::text::public.event_format_value,
    ALTER COLUMN stream_url TYPE VARCHAR(50);

ALTER TABLE public.teacher
    ALTER COLUMN position_id TYPE INTEGER,
    ALTER COLUMN structural_unit_id TYPE INTEGER,
    ALTER COLUMN workplace_id TYPE INTEGER,
    ALTER COLUMN last_name TYPE VARCHAR(25),
    ALTER COLUMN first_name TYPE VARCHAR(25),
    ALTER COLUMN middle_name TYPE VARCHAR(25),
    ALTER COLUMN academic_title TYPE academic_title_value
        USING academic_title::text::public.academic_title_value;

ALTER TABLE public.volunteer
    ALTER COLUMN study_group_id TYPE INTEGER,
    ALTER COLUMN specialty_id TYPE INTEGER,
    ALTER COLUMN faculty_id TYPE INTEGER,
    ALTER COLUMN last_name TYPE VARCHAR(25),
    ALTER COLUMN first_name TYPE VARCHAR(25),
    ALTER COLUMN middle_name TYPE VARCHAR(25),
    ALTER COLUMN course_number TYPE INTEGER;

ALTER TABLE public.participant_preference
    DROP CONSTRAINT participant_preference_pkey,
    ADD COLUMN id SERIAL PRIMARY KEY,
    ADD UNIQUE (participant_id, master_class_id),
    ALTER COLUMN participant_id TYPE INTEGER,
    ALTER COLUMN master_class_id TYPE INTEGER,
    ALTER COLUMN priority TYPE INTEGER;

ALTER TABLE public.master_class_classroom
    DROP CONSTRAINT master_class_classroom_pkey,
    ADD COLUMN id SERIAL PRIMARY KEY,
    ADD UNIQUE (master_class_id, classroom_id),
    ALTER COLUMN master_class_id TYPE INTEGER,
    ALTER COLUMN classroom_id TYPE INTEGER;

ALTER TABLE public.master_class_teacher
    DROP CONSTRAINT master_class_teacher_pkey,
    ADD COLUMN id SERIAL PRIMARY KEY,
    ADD UNIQUE (master_class_id, teacher_id),
    ALTER COLUMN master_class_id TYPE INTEGER,
    ALTER COLUMN teacher_id TYPE INTEGER;

ALTER TABLE public.teacher_academic_degree
    DROP CONSTRAINT teacher_academic_degree_pkey,
    ADD COLUMN id SERIAL PRIMARY KEY,
    ADD UNIQUE (teacher_id, academic_degree_id),
    ALTER COLUMN teacher_id TYPE INTEGER,
    ALTER COLUMN academic_degree_id TYPE INTEGER;

ALTER TABLE public.master_class_volunteer
    DROP CONSTRAINT master_class_volunteer_pkey,
    ADD COLUMN id SERIAL PRIMARY KEY,
    ADD UNIQUE (master_class_id, volunteer_id),
    ALTER COLUMN master_class_id TYPE INTEGER,
    ALTER COLUMN volunteer_id TYPE INTEGER;

ALTER TABLE public.participant_assignment
    ALTER COLUMN participant_id TYPE INTEGER,
    ALTER COLUMN master_class_id TYPE INTEGER,
    ALTER COLUMN priority TYPE INTEGER;

ALTER TABLE public.participant_consent
    ALTER COLUMN participant_id TYPE INTEGER;

ALTER TABLE public.participant ADD CONSTRAINT participant_dictation_score_check
    CHECK (dictation_score >= 0 AND dictation_score < 'Infinity');
ALTER TABLE public.master_class ADD CONSTRAINT master_class_check
    CHECK ((event_format = 'online' AND stream_url IS NOT NULL) OR event_format = 'offline');

SELECT format('ALTER TABLE %s ADD CONSTRAINT %I %s', relation, conname, definition)
FROM career_foreign_keys
\gexec

\ir read_models.sql

GRANT SELECT, INSERT, UPDATE, DELETE ON public.v_master_class_statistics, public.v_dictation_results TO event_manager;
GRANT SELECT ON public.v_master_class_statistics, public.v_dictation_results TO event_reader;
GRANT SELECT ON public.v_dictation_results TO participant_registrar, event_volunteer, event_teacher;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO event_manager;
GRANT USAGE, SELECT ON SEQUENCE public.master_class_id_seq, public.teacher_id_seq, public.volunteer_id_seq TO workshop_coordinator;
GRANT USAGE, SELECT ON SEQUENCE public.participant_id_seq, public.educational_institution_id_seq TO participant_registrar;
\endif

COMMIT;
