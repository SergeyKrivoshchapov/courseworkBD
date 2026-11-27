-- Точная структура 19 таблиц из предыдущей лабораторной №3.
-- Запускать ТОЛЬКО на новой пустой базе.

CREATE TABLE city (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE educational_institution (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE classroom (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_number VARCHAR(50) NOT NULL UNIQUE
);
 
CREATE TABLE position (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE structural_unit (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE workplace (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_type VARCHAR(100) NOT NULL,
    organization_name VARCHAR(255) NOT NULL,
    UNIQUE (organization_type, organization_name)
);
 
CREATE TABLE academic_degree (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE study_group (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);
 
CREATE TABLE specialty (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE faculty (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE
);
 
CREATE TABLE participant (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    educational_institution_id BIGINT NOT NULL
        REFERENCES educational_institution(id),
    city_id BIGINT NOT NULL REFERENCES city(id),
    last_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    school_grade SMALLINT NOT NULL CHECK (school_grade BETWEEN 1 AND 11),
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(30) NOT NULL UNIQUE,
    participation_format VARCHAR(10) NOT NULL
        CHECK (participation_format IN ('offline', 'online')),
    consent_url VARCHAR(1000) NOT NULL,
    dictation_score NUMERIC(6,2) CHECK (dictation_score >= 0),
    prize_name VARCHAR(255),
    certificate_type VARCHAR(30)
        CHECK (certificate_type IN ('participant', 'winner', 'prize_winner'))
);
 
CREATE TABLE master_class (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    target_age SMALLINT NOT NULL CHECK (target_age > 0),
    max_participants INTEGER CHECK (max_participants > 0),
    event_date DATE NOT NULL,
    event_format VARCHAR(10) NOT NULL
        CHECK (event_format IN ('offline', 'online')),
    stream_url VARCHAR(1000),
    CHECK ((event_format = 'online' AND stream_url IS NOT NULL)
           OR event_format = 'offline')
);
 
CREATE TABLE teacher (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    position_id BIGINT NOT NULL REFERENCES position(id),
    structural_unit_id BIGINT NOT NULL REFERENCES structural_unit(id),
    workplace_id BIGINT NOT NULL REFERENCES workplace(id),
    last_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    academic_title VARCHAR(255)
);
 
CREATE TABLE volunteer (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    study_group_id BIGINT NOT NULL REFERENCES study_group(id),
    specialty_id BIGINT NOT NULL REFERENCES specialty(id),
    faculty_id BIGINT NOT NULL REFERENCES faculty(id),
    last_name VARCHAR(100) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    course_number SMALLINT NOT NULL CHECK (course_number > 0)
);
 
CREATE TABLE participant_preference (
    participant_id BIGINT NOT NULL REFERENCES participant(id) ON DELETE CASCADE,
    master_class_id BIGINT NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    priority SMALLINT NOT NULL CHECK (priority BETWEEN 1 AND 5),
    PRIMARY KEY (participant_id, master_class_id)
);
 
CREATE TABLE master_class_classroom (
    master_class_id BIGINT NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    classroom_id BIGINT NOT NULL REFERENCES classroom(id),
    PRIMARY KEY (master_class_id, classroom_id)
);
 
CREATE TABLE master_class_teacher (
    master_class_id BIGINT NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    teacher_id BIGINT NOT NULL REFERENCES teacher(id),
    PRIMARY KEY (master_class_id, teacher_id)
);
 
CREATE TABLE teacher_academic_degree (
    teacher_id BIGINT NOT NULL REFERENCES teacher(id) ON DELETE CASCADE,
    academic_degree_id BIGINT NOT NULL REFERENCES academic_degree(id),
    PRIMARY KEY (teacher_id, academic_degree_id)
);
 
CREATE TABLE master_class_volunteer (
    master_class_id BIGINT NOT NULL REFERENCES master_class(id) ON DELETE CASCADE,
    volunteer_id BIGINT NOT NULL REFERENCES volunteer(id),
    PRIMARY KEY (master_class_id, volunteer_id)
);

