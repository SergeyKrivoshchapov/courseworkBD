-- Лабораторная работа №7/8, вариант 31. Выполнить от postgres в career_event_db.

-- Требует уже существующие роли и таблицы из лабораторных №3 и №5.

CREATE SCHEMA IF NOT EXISTS app_meta;

CREATE TABLE IF NOT EXISTS app_meta.app_user (

    username TEXT PRIMARY KEY, role_code TEXT NOT NULL CHECK (role_code IN ('manager','coordinator','registrar','volunteer','teacher')),

    active BOOLEAN NOT NULL DEFAULT TRUE

);

CREATE TABLE IF NOT EXISTS app_meta.menu (

    id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES app_meta.menu(id),

    caption TEXT NOT NULL, module TEXT, handler TEXT, entity_name TEXT,

    display_order INTEGER NOT NULL DEFAULT 0

);

CREATE TABLE IF NOT EXISTS app_meta.role_permission (

    role_code TEXT NOT NULL, menu_id INTEGER NOT NULL REFERENCES app_meta.menu(id),

    can_read BOOLEAN NOT NULL DEFAULT FALSE, can_create BOOLEAN NOT NULL DEFAULT FALSE,

    can_update BOOLEAN NOT NULL DEFAULT FALSE, can_delete BOOLEAN NOT NULL DEFAULT FALSE,

    PRIMARY KEY(role_code,menu_id)

);

-- Аутентификация выполняется непосредственно PostgreSQL по SCRAM-SHA-256, не через app_user.

INSERT INTO app_meta.app_user(username,role_code) VALUES

('manager_user','manager'),
('coordinator_user','coordinator'),
('registrar_user','registrar'),
('volunteer_user','volunteer'),
('teacher_user','teacher') ON CONFLICT(username) DO UPDATE SET role_code=EXCLUDED.role_code;

INSERT INTO app_meta.menu(id,parent_id,caption,module,handler,entity_name,display_order) VALUES

(1, NULL, 'Таблицы', NULL, NULL, NULL, 1),
(2, NULL, 'Справочники', NULL, NULL, NULL, 2),
(3, NULL, 'Документы', NULL, NULL, NULL, 3),
(4, NULL, 'Разное', NULL, NULL, NULL, 4),
(5, NULL, 'Справка', NULL, NULL, NULL, 5),
(10, 2, 'Города', 'references', 'table', 'city', 10),
(11, 2, 'Учебные заведения', 'references', 'table', 'educational_institution', 11),
(12, 2, 'Аудитории', 'references', 'table', 'classroom', 12),
(13, 2, 'Должности', 'references', 'table', 'position', 13),
(14, 2, 'Подразделения', 'references', 'table', 'structural_unit', 14),
(15, 2, 'Места работы', 'references', 'table', 'workplace', 15),
(16, 2, 'Учёные степени', 'references', 'table', 'academic_degree', 16),
(17, 2, 'Учебные группы', 'references', 'table', 'study_group', 17),
(18, 2, 'Специальности', 'references', 'table', 'specialty', 18),
(19, 2, 'Факультеты', 'references', 'table', 'faculty', 19),
(20, 1, 'Участники', 'tables', 'table', 'participant', 20),
(21, 1, 'Мастер-классы', 'tables', 'table', 'master_class', 21),
(22, 1, 'Преподаватели', 'tables', 'table', 'teacher', 22),
(23, 1, 'Волонтёры', 'tables', 'table', 'volunteer', 23),
(24, 1, 'Предпочтения участников', 'tables', 'table', 'participant_preference', 24),
(25, 1, 'Аудитории мастер-классов', 'tables', 'table', 'master_class_classroom', 25),
(26, 1, 'Преподаватели мастер-классов', 'tables', 'table', 'master_class_teacher', 26),
(27, 1, 'Степени преподавателей', 'tables', 'table', 'teacher_academic_degree', 27),
(28, 1, 'Волонтёры мастер-классов', 'tables', 'table', 'master_class_volunteer', 28),
(29, 3, 'Реестр участников', 'documents', 'report', 'participants', 29),
(30, 3, 'Расписание мастер-классов', 'documents', 'report', 'workshops', 30),
(31, 3, 'Предпочтения участников', 'documents', 'report', 'preferences', 31),
(32, 3, 'Результаты цифрового диктанта', 'documents', 'report', 'dictation', 32),
(33, 3, 'Преподаватели и места работы', 'documents', 'report', 'staff', 33),
(80, 3, 'Конструктор запросов', 'documents', 'query', NULL, 80),
(81, 4, 'Настройка', 'utilities', 'settings', NULL, 81),
(82, 4, 'Сменить пароль', 'utilities', 'password', NULL, 82),
(83, 5, 'Руководство пользователя', 'utilities', 'help', NULL, 83),
(84, 5, 'О программе', 'utilities', 'about', NULL, 84),
(85, 4, 'Выход из профиля', 'utilities', 'logout', NULL, 85),
(86, NULL, 'Аналитика', 'analytics', 'analytics', NULL, 6)
ON CONFLICT(id) DO UPDATE SET parent_id=EXCLUDED.parent_id,caption=EXCLUDED.caption,module=EXCLUDED.module,handler=EXCLUDED.handler,entity_name=EXCLUDED.entity_name,display_order=EXCLUDED.display_order;

INSERT INTO app_meta.role_permission(role_code,menu_id,can_read,can_create,can_update,can_delete) VALUES

('manager',1,true,false,false,false),
('manager',2,true,false,false,false),
('manager',3,true,false,false,false),
('manager',4,true,false,false,false),
('manager',5,true,false,false,false),
('manager',10,true,true,true,true),
('manager',11,true,true,true,true),
('manager',12,true,true,true,true),
('manager',13,true,true,true,true),
('manager',14,true,true,true,true),
('manager',15,true,true,true,true),
('manager',16,true,true,true,true),
('manager',17,true,true,true,true),
('manager',18,true,true,true,true),
('manager',19,true,true,true,true),
('manager',20,true,true,true,true),
('manager',21,true,true,true,true),
('manager',22,true,true,true,true),
('manager',23,true,true,true,true),
('manager',24,true,true,true,true),
('manager',25,true,true,true,true),
('manager',26,true,true,true,true),
('manager',27,true,true,true,true),
('manager',28,true,true,true,true),
('manager',29,true,false,false,false),
('manager',30,true,false,false,false),
('manager',31,true,false,false,false),
('manager',32,true,false,false,false),
('manager',33,true,false,false,false),
('manager',80,true,false,false,false),
('manager',81,true,false,false,false),
('manager',82,true,false,false,false),
('manager',83,true,false,false,false),
('manager',84,true,false,false,false),
('manager',85,true,false,false,false),
('coordinator',1,true,false,false,false),
('coordinator',2,true,false,false,false),
('coordinator',3,true,false,false,false),
('coordinator',4,true,false,false,false),
('coordinator',5,true,false,false,false),
('coordinator',10,false,false,false,false),
('coordinator',11,false,false,false,false),
('coordinator',12,false,false,false,false),
('coordinator',13,false,false,false,false),
('coordinator',14,false,false,false,false),
('coordinator',15,false,false,false,false),
('coordinator',16,false,false,false,false),
('coordinator',17,false,false,false,false),
('coordinator',18,false,false,false,false),
('coordinator',19,false,false,false,false),
('coordinator',20,false,false,false,false),
('coordinator',21,true,true,true,true),
('coordinator',22,true,true,true,true),
('coordinator',23,true,true,true,true),
('coordinator',24,false,false,false,false),
('coordinator',25,false,false,false,false),
('coordinator',26,false,false,false,false),
('coordinator',27,false,false,false,false),
('coordinator',28,false,false,false,false),
('coordinator',29,false,false,false,false),
('coordinator',30,true,false,false,false),
('coordinator',31,false,false,false,false),
('coordinator',32,false,false,false,false),
('coordinator',33,true,false,false,false),
('coordinator',80,true,false,false,false),
('coordinator',81,true,false,false,false),
('coordinator',82,true,false,false,false),
('coordinator',83,true,false,false,false),
('coordinator',84,true,false,false,false),
('coordinator',85,true,false,false,false),
('registrar',1,true,false,false,false),
('registrar',2,true,false,false,false),
('registrar',3,true,false,false,false),
('registrar',4,true,false,false,false),
('registrar',5,true,false,false,false),
('registrar',10,false,false,false,false),
('registrar',11,true,true,true,true),
('registrar',12,false,false,false,false),
('registrar',13,false,false,false,false),
('registrar',14,false,false,false,false),
('registrar',15,false,false,false,false),
('registrar',16,false,false,false,false),
('registrar',17,false,false,false,false),
('registrar',18,false,false,false,false),
('registrar',19,false,false,false,false),
('registrar',20,true,true,true,true),
('registrar',21,false,false,false,false),
('registrar',22,false,false,false,false),
('registrar',23,false,false,false,false),
('registrar',24,false,false,false,false),
('registrar',25,false,false,false,false),
('registrar',26,false,false,false,false),
('registrar',27,false,false,false,false),
('registrar',28,false,false,false,false),
('registrar',29,true,false,false,false),
('registrar',30,false,false,false,false),
('registrar',31,false,false,false,false),
('registrar',32,true,false,false,false),
('registrar',33,false,false,false,false),
('registrar',80,true,false,false,false),
('registrar',81,true,false,false,false),
('registrar',82,true,false,false,false),
('registrar',83,true,false,false,false),
('registrar',84,true,false,false,false),
('registrar',85,true,false,false,false),
('volunteer',1,true,false,false,false),
('volunteer',2,true,false,false,false),
('volunteer',3,true,false,false,false),
('volunteer',4,true,false,false,false),
('volunteer',5,true,false,false,false),
('volunteer',10,false,false,false,false),
('volunteer',11,true,false,false,false),
('volunteer',12,false,false,false,false),
('volunteer',13,false,false,false,false),
('volunteer',14,false,false,false,false),
('volunteer',15,false,false,false,false),
('volunteer',16,false,false,false,false),
('volunteer',17,false,false,false,false),
('volunteer',18,false,false,false,false),
('volunteer',19,false,false,false,false),
('volunteer',20,true,false,false,false),
('volunteer',21,true,false,false,false),
('volunteer',22,true,false,false,false),
('volunteer',23,false,false,false,false),
('volunteer',24,false,false,false,false),
('volunteer',25,false,false,false,false),
('volunteer',26,false,false,false,false),
('volunteer',27,false,false,false,false),
('volunteer',28,false,false,false,false),
('volunteer',29,true,false,false,false),
('volunteer',30,true,false,false,false),
('volunteer',31,false,false,false,false),
('volunteer',32,true,false,false,false),
('volunteer',33,false,false,false,false),
('volunteer',80,true,false,false,false),
('volunteer',81,true,false,false,false),
('volunteer',82,true,false,false,false),
('volunteer',83,true,false,false,false),
('volunteer',84,true,false,false,false),
('volunteer',85,true,false,false,false),
('teacher',1,true,false,false,false),
('teacher',2,true,false,false,false),
('teacher',3,true,false,false,false),
('teacher',4,true,false,false,false),
('teacher',5,true,false,false,false),
('teacher',10,false,false,false,false),
('teacher',11,false,false,false,false),
('teacher',12,false,false,false,false),
('teacher',13,false,false,false,false),
('teacher',14,false,false,false,false),
('teacher',15,false,false,false,false),
('teacher',16,false,false,false,false),
('teacher',17,false,false,false,false),
('teacher',18,false,false,false,false),
('teacher',19,false,false,false,false),
('teacher',20,true,false,false,false),
('teacher',21,true,false,false,false),
('teacher',22,false,false,false,false),
('teacher',23,false,false,false,false),
('teacher',24,false,false,false,false),
('teacher',25,false,false,false,false),
('teacher',26,false,false,false,false),
('teacher',27,false,false,false,false),
('teacher',28,false,false,false,false),
('teacher',29,true,false,false,false),
('teacher',30,true,false,false,false),
('teacher',31,false,false,false,false),
('teacher',32,true,false,false,false),
('teacher',33,false,false,false,false),
('teacher',80,true,false,false,false),
('teacher',81,true,false,false,false),
('teacher',82,true,false,false,false),
('teacher',83,true,false,false,false),
('teacher',84,true,false,false,false),
('teacher',85,true,false,false,false),
('manager',86,true,false,false,false),
('coordinator',86,false,false,false,false),
('registrar',86,false,false,false,false),
('volunteer',86,false,false,false,false),
('teacher',86,false,false,false,false)
ON CONFLICT (role_code,menu_id) DO UPDATE SET can_read=EXCLUDED.can_read,can_create=EXCLUDED.can_create,can_update=EXCLUDED.can_update,can_delete=EXCLUDED.can_delete;

-- Только чтение метаданных. Фактический запрет CRUD обеспечивает PostgreSQL.

GRANT USAGE ON SCHEMA app_meta TO event_manager;

GRANT SELECT ON app_meta.app_user, app_meta.menu, app_meta.role_permission TO event_manager;

GRANT USAGE ON SCHEMA app_meta TO workshop_coordinator;

GRANT SELECT ON app_meta.app_user, app_meta.menu, app_meta.role_permission TO workshop_coordinator;

GRANT USAGE ON SCHEMA app_meta TO participant_registrar;

GRANT SELECT ON app_meta.app_user, app_meta.menu, app_meta.role_permission TO participant_registrar;

GRANT USAGE ON SCHEMA app_meta TO event_volunteer;

GRANT SELECT ON app_meta.app_user, app_meta.menu, app_meta.role_permission TO event_volunteer;

GRANT USAGE ON SCHEMA app_meta TO event_teacher;

GRANT SELECT ON app_meta.app_user, app_meta.menu, app_meta.role_permission TO event_teacher;

GRANT SELECT ON public.position, public.structural_unit, public.workplace, public.study_group, public.specialty, public.faculty TO workshop_coordinator;

GRANT SELECT ON public.city TO participant_registrar;

GRANT SELECT ON public.city TO event_volunteer;

GRANT SELECT ON public.city, public.educational_institution TO event_teacher;

-- При старом способе хранения паролей PostgreSQL перевести password_encryption в scram-sha-256 и сменить пароли ролей отдельно.
