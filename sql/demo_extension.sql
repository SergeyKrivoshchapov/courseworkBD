BEGIN;

SELECT pg_advisory_xact_lock(hashtext('career_event_demo_extension'));

INSERT INTO city (name) VALUES
    ('Тогучин'),
    ('Болотное'),
    ('Черепаново'),
    ('Карасук'),
    ('Купино'),
    ('Барабинск'),
    ('Куйбышев'),
    ('Чулым'),
    ('Каргат'),
    ('Ордынское'),
    ('Коченёво')
ON CONFLICT DO NOTHING;

INSERT INTO educational_institution (name) VALUES
    ('Школа «Север»'),
    ('Школа «Горизонт»'),
    ('Школа «Вектор»'),
    ('Школа «Кедр»'),
    ('Школа «Рассвет»'),
    ('Школа «Исток»'),
    ('Школа «Спектр»'),
    ('Школа «Парус»'),
    ('Школа «Сфера»'),
    ('Школа «Созвездие»'),
    ('Школа «Ритм»')
ON CONFLICT DO NOTHING;

INSERT INTO classroom (room_number) VALUES
    (104),
    (105),
    (107),
    (208),
    (210),
    (212),
    (303),
    (307),
    (312),
    (404),
    (411)
ON CONFLICT DO NOTHING;

INSERT INTO position (name) VALUES
    ('Тьютор'),
    ('Лаборант'),
    ('Руководитель лаборатории'),
    ('Младший научный сотрудник'),
    ('Главный инженер'),
    ('Эксперт'),
    ('Наставник'),
    ('Куратор программы'),
    ('Проектировщик'),
    ('Аналитик'),
    ('Разработчик')
ON CONFLICT DO NOTHING;

INSERT INTO structural_unit (name) VALUES
    ('Центр прикладных разработок'),
    ('Кафедра радиотехники'),
    ('Лаборатория Интернета вещей'),
    ('Кафедра вычислительной техники'),
    ('Центр цифровых технологий'),
    ('Кафедра мехатроники'),
    ('Лаборатория компьютерного зрения'),
    ('Центр анализа данных'),
    ('Кафедра схемотехники'),
    ('Лаборатория защиты информации'),
    ('Центр проектного обучения')
ON CONFLICT DO NOTHING;

INSERT INTO workplace (organization_type, organization_name) VALUES
    ('ВУЗ', 'Учебный центр «Квант»'),
    ('ООО', '«Северные технологии»'),
    ('АО', '«Вектор приборов»'),
    ('ВУЗ', 'Институт прикладных систем'),
    ('ООО', '«Линия кода»'),
    ('АО', '«Инженерный проект»'),
    ('ВУЗ', 'Учебный центр «Сигнал»'),
    ('ООО', '«Платформа данных»'),
    ('АО', '«Контур автоматики»'),
    ('ВУЗ', 'Институт цифровой практики'),
    ('ООО', '«РобоЛаб»')
ON CONFLICT DO NOTHING;

INSERT INTO study_group (name) VALUES
    ('АСУ-112'),
    ('РТ-223'),
    ('ИВТ-325'),
    ('ВТ-224'),
    ('ЦТ-114'),
    ('МТР-417'),
    ('КЗ-219'),
    ('АД-323'),
    ('СТ-229'),
    ('ЗИ-324'),
    ('ПО-117')
ON CONFLICT DO NOTHING;

INSERT INTO specialty (name) VALUES
    ('Информационная безопасность'),
    ('Разработка мобильных приложений'),
    ('Компьютерное зрение'),
    ('Приборостроение'),
    ('Цифровые коммуникации'),
    ('Мехатроника'),
    ('Системный анализ'),
    ('Анализ данных'),
    ('Схемотехника'),
    ('Защита информации'),
    ('Инженерное проектирование')
ON CONFLICT DO NOTHING;

INSERT INTO faculty (name) VALUES
    ('Факультет радиотехники'),
    ('Факультет проектирования'),
    ('Факультет компьютерных наук'),
    ('Факультет энергетики'),
    ('Факультет цифровых коммуникаций'),
    ('Факультет мехатроники'),
    ('Факультет системного анализа'),
    ('Факультет анализа данных'),
    ('Факультет электроники'),
    ('Факультет защиты информации'),
    ('Факультет инженерных проектов')
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_people (
    n integer, last_name text, first_name text, middle_name text, grade school_grade_value,
    format participation_format_value, score double precision, institution text, city text
) ON COMMIT DROP;

INSERT INTO demo_people VALUES
    (1, 'Белова', 'Софья', 'Денисовна', '11', 'offline', 81, 'Школа «Север»', 'Тогучин'),
    (2, 'Громов', 'Лев', 'Ильич', '10', 'online', 57, 'Школа «Горизонт»', 'Болотное'),
    (3, 'Калинина', 'Вера', 'Павловна', '9', 'offline', 72, 'Школа «Вектор»', 'Черепаново'),
    (4, 'Данилов', 'Артём', 'Антонович', '10', 'online', 38, 'Школа «Кедр»', 'Карасук'),
    (5, 'Рыбакова', 'Полина', 'Егоровна', '11', 'offline', 91, 'Школа «Рассвет»', 'Купино'),
    (6, 'Андреев', 'Илья', 'Андреевич', '9', 'online', 67, 'Школа «Исток»', 'Барабинск'),
    (7, 'Киселёва', 'Ева', 'Олеговна', '8', 'offline', NULL, 'Школа «Спектр»', 'Куйбышев'),
    (8, 'Мельников', 'Марк', 'Дмитриевич', '11', 'online', 86, 'Школа «Парус»', 'Чулым'),
    (9, 'Николаева', 'Алиса', 'Ивановна', '10', 'offline', 52, 'Школа «Сфера»', 'Каргат'),
    (10, 'Орехов', 'Даниил', 'Глебович', '9', 'online', NULL, 'Школа «Созвездие»', 'Ордынское'),
    (11, 'Зайцева', 'Нина', 'Львовна', '11', 'offline', 73, 'Школа «Ритм»', 'Коченёво');

INSERT INTO participant (educational_institution_id, city_id, last_name, first_name, middle_name,
                         school_grade, email, phone, participation_format, consent_url,
                         dictation_score, prize_name, certificate_type)
SELECT e.id, c.id, p.last_name, p.first_name, p.middle_name, p.grade,
       format('demo31.%s@example.invalid',p.n), '+700000010' || lpad(p.n::text,2,'0'), p.format,
       format('https://consent.example.invalid/demo-%s.pdf',p.n), p.score,
       CASE WHEN p.score >= 85 THEN 'Демонстрационный набор' WHEN p.score >= 70 THEN 'Наклейки' END,
       (CASE WHEN p.score >= 85 THEN 'winner' WHEN p.score >= 70 THEN 'prize_winner'
             WHEN p.score IS NOT NULL THEN 'participant' END)::certificate_type_value
FROM demo_people p JOIN educational_institution e ON e.name=p.institution JOIN city c ON c.name=p.city
ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_workshops (
    n integer, name text, description text, event_format event_format_value, room integer
) ON COMMIT DROP;

INSERT INTO demo_workshops VALUES
    (1, 'Безопасность веб-приложений', 'Проверка правил доступа учебного сайта', 'offline', 104),
    (2, 'Основы облачных вычислений', 'Виртуальные машины и контейнеры', 'online', 105),
    (3, 'Компьютерная графика', 'Работа с цветом и простыми шейдерами', 'offline', 107),
    (4, 'Проектирование API', 'Контракт интерфейса и обмен данными', 'online', 208),
    (5, 'Разработка мобильных приложений', 'Создание экранов учебного проекта', 'offline', 210),
    (6, 'Анализ открытых данных', 'Очистка и визуализация набора данных', 'online', 212),
    (7, 'Микроконтроллеры', 'Подключение датчика и сбор сигналов', 'offline', 303),
    (8, 'Нейросети для изображений', 'Классификация учебных изображений', 'online', 307),
    (9, 'Разработка чат-ботов', 'Диалоговые сценарии и обработка команд', 'offline', 312),
    (10, 'Визуализация данных', 'Подготовка интерактивной диаграммы', 'online', 404),
    (11, 'Инженерия программных систем', 'Моделирование требований и компонентов', 'offline', 411);

INSERT INTO master_class (name, description, target_age, max_participants, event_date, event_format, stream_url)
SELECT name, description, 14 + n % 4, CASE WHEN event_format='offline' THEN 12 + n END,
       DATE '2026-11-07' + (n-1)/2, event_format,
       CASE WHEN event_format='online' THEN format('https://stream.example.invalid/demo-%s', n) END
FROM demo_workshops ORDER BY n
ON CONFLICT (name) DO NOTHING;

CREATE TEMP TABLE demo_teachers (
    n integer, last_name text, first_name text, middle_name text, academic_title academic_title_value,
    position text, unit text, organization_type organization_type_value, workplace text
) ON COMMIT DROP;

INSERT INTO demo_teachers VALUES
    (1, 'Тихонов', 'Михаил', 'Петрович', 'Доцент', 'Тьютор', 'Центр прикладных разработок', 'ВУЗ', 'Учебный центр «Квант»'),
    (2, 'Фомина', 'Оксана', 'Львовна', 'Профессор', 'Лаборант', 'Кафедра радиотехники', 'ООО', '«Северные технологии»'),
    (3, 'Корнеев', 'Иван', 'Семёнович', 'Старший преподаватель', 'Руководитель лаборатории', 'Лаборатория Интернета вещей', 'АО', '«Вектор приборов»'),
    (4, 'Лукина', 'Валерия', 'Олеговна', 'Ассистент', 'Младший научный сотрудник', 'Кафедра вычислительной техники', 'ВУЗ', 'Институт прикладных систем'),
    (5, 'Назаров', 'Роман', 'Ильич', 'Преподаватель', 'Главный инженер', 'Центр цифровых технологий', 'ООО', '«Линия кода»'),
    (6, 'Полякова', 'Лидия', 'Андреевна', 'Инженер', 'Эксперт', 'Кафедра мехатроники', 'АО', '«Инженерный проект»'),
    (7, 'Мартынов', 'Павел', 'Степанович', 'Методист', 'Наставник', 'Лаборатория компьютерного зрения', 'ВУЗ', 'Учебный центр «Сигнал»'),
    (8, 'Федосеева', 'Тамара', 'Михайловна', 'Ведущий инженер', 'Куратор программы', 'Центр анализа данных', 'ООО', '«Платформа данных»'),
    (9, 'Яковлев', 'Денис', 'Антонович', 'Преподаватель', 'Проектировщик', 'Кафедра схемотехники', 'АО', '«Контур автоматики»'),
    (10, 'Карпова', 'Ирина', 'Васильевна', 'Специалист', 'Аналитик', 'Лаборатория защиты информации', 'ВУЗ', 'Институт цифровой практики'),
    (11, 'Осипов', 'Алексей', 'Леонидович', 'Доцент', 'Разработчик', 'Центр проектного обучения', 'ООО', '«РобоЛаб»');

INSERT INTO teacher (position_id, structural_unit_id, workplace_id, last_name, first_name, middle_name, academic_title)
SELECT p.id, u.id, w.id, t.last_name, t.first_name, t.middle_name, t.academic_title
FROM demo_teachers t JOIN position p ON p.name=t.position JOIN structural_unit u ON u.name=t.unit
JOIN workplace w ON w.organization_type=t.organization_type AND w.organization_name=t.workplace
WHERE NOT EXISTS (SELECT FROM teacher x WHERE (x.last_name,x.first_name,x.middle_name)=(t.last_name,t.first_name,t.middle_name))
ORDER BY t.n;

CREATE TEMP TABLE demo_volunteers (
    n integer, last_name text, first_name text, middle_name text, cohort text, specialty text, faculty text
) ON COMMIT DROP;

INSERT INTO demo_volunteers VALUES
    (1, 'Савина', 'Дарья', 'Петровна', 'АСУ-112', 'Информационная безопасность', 'Факультет радиотехники'),
    (2, 'Баранов', 'Виктор', 'Ильич', 'РТ-223', 'Разработка мобильных приложений', 'Факультет проектирования'),
    (3, 'Тарасова', 'Яна', 'Егоровна', 'ИВТ-325', 'Компьютерное зрение', 'Факультет компьютерных наук'),
    (4, 'Климов', 'Ярослав', 'Алексеевич', 'ВТ-224', 'Приборостроение', 'Факультет энергетики'),
    (5, 'Галиева', 'Алина', 'Рамилевна', 'ЦТ-114', 'Цифровые коммуникации', 'Факультет цифровых коммуникаций'),
    (6, 'Фадеев', 'Павел', 'Сергеевич', 'МТР-417', 'Мехатроника', 'Факультет мехатроники'),
    (7, 'Белоусова', 'Анастасия', 'Романовна', 'КЗ-219', 'Системный анализ', 'Факультет системного анализа'),
    (8, 'Шилов', 'Михаил', 'Игоревич', 'АД-323', 'Анализ данных', 'Факультет анализа данных'),
    (9, 'Рябова', 'Варвара', 'Андреевна', 'СТ-229', 'Схемотехника', 'Факультет электроники'),
    (10, 'Никитин', 'Олег', 'Владимирович', 'ЗИ-324', 'Защита информации', 'Факультет защиты информации'),
    (11, 'Мишина', 'Ульяна', 'Семёновна', 'ПО-117', 'Инженерное проектирование', 'Факультет инженерных проектов');

INSERT INTO volunteer (study_group_id, specialty_id, faculty_id, last_name, first_name, middle_name, course_number)
SELECT g.id, s.id, f.id, v.last_name, v.first_name, v.middle_name, 1 + v.n % 4
FROM demo_volunteers v JOIN study_group g ON g.name=v.cohort JOIN specialty s ON s.name=v.specialty
JOIN faculty f ON f.name=v.faculty
WHERE NOT EXISTS (SELECT FROM volunteer x WHERE (x.last_name,x.first_name,x.middle_name)=(v.last_name,v.first_name,v.middle_name))
ORDER BY v.n;

INSERT INTO participant_preference (participant_id, master_class_id, priority)
SELECT p.id, m.id, choice.rank
FROM demo_people d JOIN participant p ON p.email=format('demo31.%s@example.invalid',d.n)
JOIN LATERAL (
    SELECT w.name, row_number() OVER (ORDER BY (w.n - d.n + 11) % 11) AS rank
    FROM demo_workshops w WHERE w.event_format::text=d.format::text
) choice ON choice.rank <= CASE WHEN d.n <= 7 THEN 3 ELSE 2 END
JOIN master_class m ON m.name=choice.name
ON CONFLICT (participant_id, master_class_id) DO NOTHING;

INSERT INTO master_class_classroom (master_class_id, classroom_id)
SELECT m.id, c.id
FROM demo_workshops w JOIN master_class m ON m.name=w.name
JOIN classroom c ON c.room_number=w.room OR (w.n < 11 AND c.room_number=(
    SELECT w2.room FROM demo_workshops w2 WHERE w2.n=w.n+1))
WHERE m.event_format='offline'
ON CONFLICT (master_class_id, classroom_id) DO NOTHING;

INSERT INTO master_class_teacher (master_class_id, teacher_id)
SELECT m.id, t.id
FROM demo_workshops w JOIN master_class m ON m.name=w.name
JOIN demo_teachers d ON d.n=w.n OR (w.n <= 3 AND d.n=w.n+1)
JOIN teacher t ON (t.last_name,t.first_name,t.middle_name)=(d.last_name,d.first_name,d.middle_name)
ON CONFLICT (master_class_id, teacher_id) DO NOTHING;

INSERT INTO teacher_academic_degree (teacher_id, academic_degree_id)
SELECT t.id, a.id FROM demo_teachers d
JOIN teacher t ON (t.last_name,t.first_name,t.middle_name)=(d.last_name,d.first_name,d.middle_name)
JOIN academic_degree a ON a.name=(enum_range(NULL::degree_name_value))[d.n]
ON CONFLICT (teacher_id, academic_degree_id) DO NOTHING;

INSERT INTO master_class_volunteer (master_class_id, volunteer_id)
SELECT m.id, v.id
FROM demo_workshops w JOIN master_class m ON m.name=w.name
JOIN demo_volunteers d ON d.n=w.n OR (w.n <= 3 AND d.n=w.n+1)
JOIN volunteer v ON (v.last_name,v.first_name,v.middle_name)=(d.last_name,d.first_name,d.middle_name)
ON CONFLICT (master_class_id, volunteer_id) DO NOTHING;

INSERT INTO participant_consent (participant_id,filename,content)
SELECT id, 'demo-consent.pdf', decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCAzMTAgMjA1XSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggNjMgPj4Kc3RyZWFtCkJUIC9GMSAxNSBUZiAzOCAxNTAgVGQgKERlbW8gZGF0YSAtIG5vdCBhIHNpZ25lZCBjb25zZW50KSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwMzExIDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDI0CiUlRU9GCg==', 'base64')
FROM participant
WHERE email IN ('ivanov@example.invalid', 'petrov@example.invalid', 'sidorov@example.invalid',
    'smirnova@example.invalid', 'kuznetsov@example.invalid', 'vasilieva@example.invalid',
    'sokolov@example.invalid', 'novikova@example.invalid', 'morozov@example.invalid',
    'volkova@example.invalid', 'zaharov@example.invalid')
    OR email IN (SELECT format('demo31.%s@example.invalid',n) FROM demo_people)
ON CONFLICT (participant_id) DO NOTHING;

WITH preferred AS (
    SELECT DISTINCT ON (p.id) p.id AS participant_id, m.id AS master_class_id, pref.priority,
           m.event_format, m.max_participants
    FROM participant p
    JOIN participant_consent c ON c.participant_id=p.id AND c.filename='demo-consent.pdf'
    JOIN participant_preference pref ON pref.participant_id=p.id
    JOIN master_class m ON m.id=pref.master_class_id AND m.event_format::text=p.participation_format::text
    ORDER BY p.id,pref.priority,m.id
), candidates AS (
    SELECT *, row_number() OVER (PARTITION BY master_class_id ORDER BY priority,participant_id) AS seat
    FROM preferred
)
INSERT INTO participant_assignment (participant_id,master_class_id,priority)
SELECT participant_id,master_class_id,priority FROM candidates
WHERE NOT EXISTS (SELECT FROM participant_assignment)
  AND (event_format='online' OR seat <= max_participants)
ON CONFLICT (participant_id) DO NOTHING;

COMMIT;
