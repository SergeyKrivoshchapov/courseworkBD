CREATE TABLE city (
    id SERIAL PRIMARY KEY,
    name VARCHAR(25) NOT NULL UNIQUE
);

CREATE TABLE educational_institution (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE classroom (
    id SERIAL PRIMARY KEY,
    room_number INTEGER NOT NULL UNIQUE
);

CREATE TABLE position (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE structural_unit (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE workplace (
    id SERIAL PRIMARY KEY,
    organization_type organization_type_value NOT NULL,
    organization_name VARCHAR(50) NOT NULL,
    UNIQUE (organization_type, organization_name)
);

CREATE TABLE academic_degree (
    id SERIAL PRIMARY KEY,
    name degree_name_value NOT NULL UNIQUE
);

CREATE TABLE study_group (
    id SERIAL PRIMARY KEY,
    name VARCHAR(10) NOT NULL UNIQUE
);

CREATE TABLE specialty (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE faculty (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE participant (
    id SERIAL PRIMARY KEY,
    educational_institution_id INTEGER NOT NULL
        REFERENCES educational_institution(id),
    city_id INTEGER NOT NULL REFERENCES city(id),
    last_name VARCHAR(25) NOT NULL,
    first_name VARCHAR(25) NOT NULL,
    middle_name VARCHAR(25),
    school_grade school_grade_value NOT NULL,
    email VARCHAR(50) NOT NULL UNIQUE,
    phone VARCHAR(12) NOT NULL UNIQUE,
    participation_format participation_format_value NOT NULL,
    consent_url VARCHAR(50) NOT NULL,
    dictation_score DOUBLE PRECISION CHECK (dictation_score >= 0 AND dictation_score < 'Infinity'),
    prize_name VARCHAR(50),
    certificate_type certificate_type_value
);

CREATE TABLE master_class (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(200) NOT NULL,
    target_age INTEGER NOT NULL CHECK (target_age > 0),
    max_participants INTEGER CHECK (max_participants > 0),
    event_date DATE NOT NULL,
    event_format event_format_value NOT NULL,
    stream_url VARCHAR(50),
    CHECK ((event_format = 'online' AND stream_url IS NOT NULL)
           OR event_format = 'offline')
);

CREATE TABLE teacher (
    id SERIAL PRIMARY KEY,
    position_id INTEGER NOT NULL REFERENCES position(id),
    structural_unit_id INTEGER NOT NULL REFERENCES structural_unit(id),
    workplace_id INTEGER NOT NULL REFERENCES workplace(id),
    last_name VARCHAR(25) NOT NULL,
    first_name VARCHAR(25) NOT NULL,
    middle_name VARCHAR(25),
    academic_title academic_title_value
);

CREATE TABLE volunteer (
    id SERIAL PRIMARY KEY,
    study_group_id INTEGER NOT NULL REFERENCES study_group(id),
    specialty_id INTEGER NOT NULL REFERENCES specialty(id),
    faculty_id INTEGER NOT NULL REFERENCES faculty(id),
    last_name VARCHAR(25) NOT NULL,
    first_name VARCHAR(25) NOT NULL,
    middle_name VARCHAR(25),
    course_number INTEGER NOT NULL CHECK (course_number > 0)
);

CREATE TABLE participant_preference (
    id SERIAL PRIMARY KEY,
    participant_id INTEGER NOT NULL REFERENCES participant(id) ON DELETE CASCADE,
    master_class_id INTEGER NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    priority INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 5),
    UNIQUE (participant_id, master_class_id)
);

CREATE TABLE master_class_classroom (
    id SERIAL PRIMARY KEY,
    master_class_id INTEGER NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    classroom_id INTEGER NOT NULL REFERENCES classroom(id),
    UNIQUE (master_class_id, classroom_id)
);

CREATE TABLE master_class_teacher (
    id SERIAL PRIMARY KEY,
    master_class_id INTEGER NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    teacher_id INTEGER NOT NULL REFERENCES teacher(id),
    UNIQUE (master_class_id, teacher_id)
);

CREATE TABLE teacher_academic_degree (
    id SERIAL PRIMARY KEY,
    teacher_id INTEGER NOT NULL REFERENCES teacher(id) ON DELETE CASCADE,
    academic_degree_id INTEGER NOT NULL REFERENCES academic_degree(id),
    UNIQUE (teacher_id, academic_degree_id)
);

CREATE TABLE master_class_volunteer (
    id SERIAL PRIMARY KEY,
    master_class_id INTEGER NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    volunteer_id INTEGER NOT NULL REFERENCES volunteer(id),
    UNIQUE (master_class_id, volunteer_id)
);
