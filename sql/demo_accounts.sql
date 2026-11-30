-- На первом запуске Compose переменные передаются из локального .env.
-- В psql для уже существующей базы этот файл можно выполнить с теми же env.
\getenv demo_password CAREER_DEMO_PASSWORD
\getenv signup_password CAREER_SIGNUP_PASSWORD
SET password_encryption = 'scram-sha-256';
\if :{?demo_password}
SELECT format('ALTER ROLE %I PASSWORD %L', username, :'demo_password')
FROM app_meta.app_user
WHERE username IN ('manager_user','coordinator_user','registrar_user','volunteer_user','teacher_user','reader_user','admin_user')
  AND length(:'demo_password') >= 10
\gexec
\endif
\if :{?signup_password}
SELECT format('ALTER ROLE career_signup PASSWORD %L', :'signup_password')
WHERE length(:'signup_password') >= 10
\gexec
\endif
