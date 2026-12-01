BEGIN;
DROP FUNCTION IF EXISTS app_meta.register_account(text, text);

DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'career_signup') THEN
        ALTER ROLE career_signup NOLOGIN PASSWORD NULL;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'career_auth_probe') THEN
        CREATE ROLE career_auth_probe LOGIN NOINHERIT CONNECTION LIMIT 5;
        SET LOCAL password_encryption = 'scram-sha-256';
        ALTER ROLE career_auth_probe PASSWORD 'career-event-login-lookup';
    END IF;
END
$$;
CREATE SCHEMA IF NOT EXISTS app_auth;
REVOKE ALL ON SCHEMA app_auth FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO career_auth_probe, event_manager, event_administrator;
CREATE OR REPLACE FUNCTION app_auth.login_exists(candidate text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
    SELECT EXISTS (
        SELECT FROM app_meta.app_user AS u
        JOIN pg_roles AS r ON r.rolname = u.username
        WHERE u.username = candidate AND r.rolcanlogin
    )
$$;
REVOKE ALL ON FUNCTION app_auth.login_exists(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_auth.login_exists(text) TO career_auth_probe;

CREATE OR REPLACE FUNCTION app_auth.register_account(login_name text, password_text text, requested_role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
SET password_encryption = 'scram-sha-256'
AS $$
DECLARE
    caller_role text;
    group_name text;
BEGIN
    group_name := CASE requested_role
        WHEN 'manager' THEN 'event_manager'
        WHEN 'coordinator' THEN 'workshop_coordinator'
        WHEN 'registrar' THEN 'participant_registrar'
        WHEN 'volunteer' THEN 'event_volunteer'
        WHEN 'teacher' THEN 'event_teacher'
        WHEN 'reader' THEN 'event_reader'
        WHEN 'administrator' THEN 'event_administrator'
    END;
    IF group_name IS NULL OR login_name IS NULL
       OR login_name !~ '^[a-z][a-z0-9_]{2,30}$' OR left(login_name, 3) = 'pg_'
       OR password_text IS NULL OR char_length(password_text) NOT BETWEEN 10 AND 128
       OR password_text !~ '[[:alpha:]]' OR password_text !~ '[[:digit:]]'
       OR password_text ~ '^(SCRAM-SHA-256\$|md5[0-9a-f]{32}$)' THEN
        RAISE EXCEPTION 'Invalid registration data' USING ERRCODE = '22023';
    END IF;

    SELECT u.role_code INTO caller_role FROM app_meta.app_user AS u
    WHERE u.username = session_user AND u.active;
    IF caller_role IS DISTINCT FROM 'administrator' AND NOT COALESCE(
        caller_role = 'manager' AND requested_role NOT IN ('manager', 'administrator'), false
    ) THEN
        RAISE EXCEPTION 'Role approval required' USING ERRCODE = '42501';
    END IF;

    INSERT INTO app_meta.app_user(username, role_code) VALUES (login_name, requested_role);
    EXECUTE format('CREATE ROLE %I LOGIN INHERIT PASSWORD %L IN ROLE %I',
                   login_name, password_text, group_name);
EXCEPTION WHEN duplicate_object OR unique_violation THEN
    RAISE EXCEPTION 'Login already exists' USING ERRCODE = '23505';
END;
$$;
REVOKE ALL ON FUNCTION app_auth.register_account(text, text, text) FROM PUBLIC, career_auth_probe;
GRANT EXECUTE ON FUNCTION app_auth.register_account(text, text, text)
    TO event_manager, event_administrator;

UPDATE app_meta.app_user SET active = false WHERE role_code = 'registered' AND active;
DELETE FROM app_meta.role_permission WHERE role_code = 'registered';
CREATE OR REPLACE VIEW app_meta.user_permission WITH (security_barrier = true) AS
SELECT u.username AS user_id, p.menu_id,
       p.can_read AS r, p.can_create AS w, p.can_update AS e, p.can_delete AS d
FROM app_meta.app_user u
JOIN app_meta.role_permission p ON p.role_code = u.role_code
WHERE u.username = session_user AND u.active;
REVOKE ALL ON app_meta.user_permission FROM PUBLIC;
GRANT SELECT ON app_meta.user_permission TO event_manager, workshop_coordinator,
    participant_registrar, event_volunteer, event_teacher, event_reader, event_administrator;
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'event_registered') THEN
        REVOKE SELECT ON public.master_class FROM event_registered;
    END IF;
END
$$;
COMMIT;
