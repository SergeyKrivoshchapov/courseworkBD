CREATE TYPE public.school_grade_value AS ENUM (
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'
);
CREATE TYPE public.participation_format_value AS ENUM (
    'offline', 'online'
);
CREATE TYPE public.event_format_value AS ENUM (
    'offline', 'online'
);
CREATE TYPE public.certificate_type_value AS ENUM (
    'participant', 'winner', 'prize_winner'
);
CREATE TYPE public.organization_type_value AS ENUM (
    'ВУЗ', 'ООО', 'АО'
);
CREATE TYPE public.degree_name_value AS ENUM (
    'Кандидат технических наук', 'Доктор технических наук', 'Кандидат физ.-мат. наук', 'Доктор физ.-мат. наук', 'Кандидат экономических наук', 'Без степени', 'Кандидат педагогических наук', 'Доктор педагогических наук', 'Кандидат наук', 'Доктор наук', 'PhD'
);
CREATE TYPE public.academic_title_value AS ENUM (
    'Доцент', 'Профессор', 'Старший преподаватель', 'Ассистент', 'Заведующий кафедрой', 'Преподаватель', 'Инженер', 'Методист', 'Специалист', 'Ведущий инженер'
);
