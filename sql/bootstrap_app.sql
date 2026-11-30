-- Выполняется владельцем БД после schema.sql, functions.sql и roles.sql.
BEGIN;

CREATE SCHEMA IF NOT EXISTS app_meta;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA app_meta FROM PUBLIC;

CREATE TABLE IF NOT EXISTS app_meta.app_user (
    username text PRIMARY KEY,
    role_code text NOT NULL,
    active boolean NOT NULL DEFAULT true
);

ALTER TABLE app_meta.app_user DROP CONSTRAINT IF EXISTS app_user_role_code_check;
ALTER TABLE app_meta.app_user ADD CONSTRAINT app_user_role_code_check
    CHECK (role_code IN ('manager','coordinator','registrar','volunteer','teacher','reader','administrator','registered'));

CREATE TABLE IF NOT EXISTS app_meta.menu (
    id integer PRIMARY KEY,
    parent_id integer REFERENCES app_meta.menu(id),
    caption text NOT NULL,
    module text,
    handler text,
    entity_name text,
    display_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_meta.role_permission (
    role_code text NOT NULL,
    menu_id integer NOT NULL REFERENCES app_meta.menu(id),
    can_read boolean NOT NULL DEFAULT false,
    can_create boolean NOT NULL DEFAULT false,
    can_update boolean NOT NULL DEFAULT false,
    can_delete boolean NOT NULL DEFAULT false,
    PRIMARY KEY(role_code,menu_id)
);

INSERT INTO app_meta.app_user(username,role_code) VALUES
('manager_user','manager'), ('coordinator_user','coordinator'),
('registrar_user','registrar'), ('volunteer_user','volunteer'),
('teacher_user','teacher'), ('reader_user','reader'), ('admin_user','administrator')
ON CONFLICT(username) DO NOTHING;

INSERT INTO app_meta.menu(id,parent_id,caption,module,handler,entity_name,display_order) VALUES
(1,NULL,'Таблицы',NULL,NULL,NULL,1),
(2,NULL,'Справочники',NULL,NULL,NULL,2),
(3,NULL,'Документы',NULL,NULL,NULL,3),
(4,NULL,'Разное',NULL,NULL,NULL,5),
(5,NULL,'Справка',NULL,NULL,NULL,6),
(10,2,'Города','references','table','city',10),
(11,2,'Учебные заведения','references','table','educational_institution',11),
(12,2,'Аудитории','references','table','classroom',12),
(13,2,'Должности','references','table','position',13),
(14,2,'Подразделения','references','table','structural_unit',14),
(15,2,'Места работы','references','table','workplace',15),
(16,2,'Учёные степени','references','table','academic_degree',16),
(17,2,'Учебные группы','references','table','study_group',17),
(18,2,'Специальности','references','table','specialty',18),
(19,2,'Факультеты','references','table','faculty',19),
(20,1,'Участники','tables','table','participant',20),
(21,1,'Мастер-классы','tables','table','master_class',21),
(22,1,'Преподаватели','tables','table','teacher',22),
(23,1,'Волонтёры','tables','table','volunteer',23),
(24,1,'Предпочтения участников','tables','table','participant_preference',24),
(25,1,'Аудитории мастер-классов','tables','table','master_class_classroom',25),
(26,1,'Преподаватели мастер-классов','tables','table','master_class_teacher',26),
(27,1,'Степени преподавателей','tables','table','teacher_academic_degree',27),
(28,1,'Волонтёры мастер-классов','tables','table','master_class_volunteer',28),
(29,3,'Реестр участников','documents','report','participants',29),
(30,3,'Расписание мастер-классов','documents','report','workshops',30),
(31,3,'Предпочтения участников','documents','report','preferences',31),
(32,3,'Результаты цифрового диктанта','documents','report','dictation',32),
(33,3,'Преподаватели и места работы','documents','report','staff',33),
(34,3,'Назначения на мастер-классы','documents','report','assignments',34),
(80,3,'Конструктор SQL','documents','query',NULL,80),
(81,4,'Настройки','utilities','settings',NULL,81),
(82,4,'Сменить пароль','utilities','password',NULL,82),
(83,5,'Руководство пользователя','utilities','help',NULL,83),
(84,5,'О программе','utilities','about',NULL,84),
(85,4,'Выход','utilities','logout',NULL,85),
(86,NULL,'Аналитика','analytics','analytics',NULL,4),
(87,1,'Распределение участников','tables','assignment',NULL,87)
ON CONFLICT(id) DO UPDATE SET parent_id=EXCLUDED.parent_id,caption=EXCLUDED.caption,
module=EXCLUDED.module,handler=EXCLUDED.handler,entity_name=EXCLUDED.entity_name,display_order=EXCLUDED.display_order;

WITH roles(code, dbrole, reports) AS (VALUES
    ('manager','event_manager',ARRAY[29,30,31,32,33,34]),
    ('coordinator','workshop_coordinator',ARRAY[30,33]),
    ('registrar','participant_registrar',ARRAY[29,32]),
    ('volunteer','event_volunteer',ARRAY[29,30,32]),
    ('teacher','event_teacher',ARRAY[29,30,32]),
    ('reader','event_reader',ARRAY[29,30,31,32,33,34]),
    ('administrator','event_administrator',ARRAY[29,30,31,32,33,34]),
    ('registered','event_registered',ARRAY[]::integer[])
)
INSERT INTO app_meta.role_permission
SELECT code, m.id,
       CASE WHEN m.handler='table' THEN has_table_privilege(dbrole, 'public.' || m.entity_name, 'SELECT')
            WHEN m.handler='report' THEN m.id=ANY(reports)
            WHEN m.id=86 THEN code IN ('manager','reader','administrator')
            WHEN m.id=87 THEN code IN ('manager','administrator')
            WHEN m.id IN (2,3,80) THEN code<>'registered'
            ELSE true END,
       CASE WHEN m.handler='table' THEN has_table_privilege(dbrole, 'public.' || m.entity_name, 'INSERT') ELSE false END,
       CASE WHEN m.handler='table' THEN has_table_privilege(dbrole, 'public.' || m.entity_name, 'UPDATE') ELSE false END,
       CASE WHEN m.handler='table' THEN has_table_privilege(dbrole, 'public.' || m.entity_name, 'DELETE') ELSE false END
FROM roles CROSS JOIN app_meta.menu m
ON CONFLICT (role_code,menu_id) DO UPDATE SET
can_read=EXCLUDED.can_read,can_create=EXCLUDED.can_create,
can_update=EXCLUDED.can_update,can_delete=EXCLUDED.can_delete;

GRANT USAGE ON SCHEMA app_meta TO event_manager, workshop_coordinator, participant_registrar,
    event_volunteer, event_teacher, event_reader, event_administrator, event_registered, career_signup;

REVOKE SELECT ON app_meta.app_user FROM event_manager, workshop_coordinator,
    participant_registrar, event_volunteer, event_teacher, event_reader, event_administrator, event_registered;
CREATE OR REPLACE FUNCTION app_meta.session_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT role_code FROM app_meta.app_user WHERE username = session_user AND active $$;
REVOKE ALL ON FUNCTION app_meta.session_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_meta.session_role() TO event_manager, workshop_coordinator, participant_registrar,
    event_volunteer, event_teacher, event_reader, event_administrator, event_registered;
GRANT SELECT ON app_meta.menu, app_meta.role_permission TO event_manager, workshop_coordinator,
    participant_registrar, event_volunteer, event_teacher, event_reader, event_administrator, event_registered;

CREATE OR REPLACE FUNCTION app_meta.register_account(login_name text, password_text text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
SET password_encryption = 'scram-sha-256'
AS $$
BEGIN
    IF login_name IS NULL OR login_name !~ '^[a-z][a-z0-9_]{2,30}$'
       OR login_name LIKE 'pg\_%' ESCAPE '\'
       OR password_text IS NULL OR length(password_text) NOT BETWEEN 10 AND 128
       OR password_text !~ '[[:alpha:]]' OR password_text !~ '[[:digit:]]' THEN
        RAISE EXCEPTION 'Недопустимый логин или пароль';
    END IF;
    EXECUTE format('CREATE ROLE %I LOGIN INHERIT PASSWORD %L IN ROLE event_registered', login_name, password_text);
    INSERT INTO app_meta.app_user(username, role_code) VALUES (login_name, 'registered');
EXCEPTION WHEN duplicate_object OR unique_violation THEN
    RAISE EXCEPTION 'Логин уже занят' USING ERRCODE = '23505';
END;
$$;
REVOKE ALL ON FUNCTION app_meta.register_account(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_meta.register_account(text,text) TO career_signup;
COMMIT;
