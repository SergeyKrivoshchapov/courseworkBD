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
        -- Public credential for login existence checks only. No business-data grants.
        ALTER ROLE career_auth_probe PASSWORD 'career-event-login-lookup';
    END IF;
END
$$;
CREATE SCHEMA IF NOT EXISTS app_auth;
REVOKE ALL ON SCHEMA app_auth FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO career_auth_probe;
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
COMMIT;
