-- Проверки после применения bootstrap_app.sql
SELECT current_database() AS db, current_setting('password_encryption') AS hashing;
SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1;
SELECT role_code,COUNT(*) FILTER(WHERE can_read) AS visible_items FROM app_meta.role_permission GROUP BY role_code ORDER BY role_code;
SELECT id,caption,module,handler FROM app_meta.menu WHERE caption='Аналитика';
SELECT rolname,rolcanlogin FROM pg_roles WHERE rolname IN ('manager_user','coordinator_user','registrar_user','volunteer_user','teacher_user');
