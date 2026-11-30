"""Build the editable ГОСТ 7.32-2017 course report from SQL and source assets."""
from __future__ import annotations

import argparse
import re
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
TITLE = "Разработка фрагмента информационной системы «Профориентационное мероприятие»"
FONT = "Times New Roman"
SOURCES = [
    "Новосибирский государственный технический университет. Вариант 31. Разработка фрагмента информационной системы «Профориентационное мероприятие» : задание по дисциплине «Базы данных». — Новосибирск, 2026. — Текст : непосредственный.",
    "PostgreSQL 17 Documentation / PostgreSQL Global Development Group. — URL: https://www.postgresql.org/docs/17/ (дата обращения: 28.11.2026). — Текст : электронный.",
    "Wails Documentation. Introduction / Wails Project. — URL: https://v2.wails.io/docs/introduction/ (дата обращения: 28.11.2026). — Текст : электронный.",
    "The Go Programming Language. Command go / Go project. — URL: https://pkg.go.dev/cmd/go (дата обращения: 28.11.2026). — Текст : электронный.",
    "pgx. PostgreSQL driver and toolkit for Go / J. Christensen. — URL: https://pkg.go.dev/github.com/jackc/pgx/v5 (дата обращения: 28.11.2026). — Текст : электронный.",
    "TypeScript Handbook / Microsoft. — URL: https://www.typescriptlang.org/docs/handbook/intro.html (дата обращения: 28.11.2026). — Текст : электронный.",
    "Canvas API / MDN Web Docs. — URL: https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API (дата обращения: 28.11.2026). — Текст : электронный.",
    "Compose file reference / Docker. — URL: https://docs.docker.com/reference/compose-file/ (дата обращения: 28.11.2026). — Текст : электронный.",
    "ГОСТ 7.32–2017. Система стандартов по информации, библиотечному и издательскому делу. Отчёт о научно-исследовательской работе. Структура и правила оформления : межгосударственный стандарт. — Москва : Стандартинформ, 2017. — Текст : непосредственный.",
    "ГОСТ Р 7.0.100–2018. Система стандартов по информации, библиотечному и издательскому делу. Библиографическая запись. Библиографическое описание. Общие требования и правила составления : национальный стандарт Российской Федерации. — Москва : Стандартинформ, 2018. — Текст : непосредственный.",
]


def node(name, **values):
    item = OxmlElement("w:" + name)
    for key, value in values.items():
        item.set(qn("w:" + key), str(value))
    return item


def font(style, size=14, bold=False):
    style.font.name = FONT
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.color.rgb = RGBColor(0, 0, 0)
    properties = style._element.get_or_add_rPr()
    families = properties.rFonts
    for family in ("ascii", "hAnsi", "eastAsia", "cs"):
        families.set(qn("w:" + family), FONT)
    properties.append(node("lang", val="ru-RU"))


class Report:
    def __init__(self):
        self.doc = Document()
        self.figures = self.tables = self.appendix_figures = 0
        self.section = self.doc.sections[0]
        sec = self.section
        sec.page_width, sec.page_height = Cm(21), Cm(29.7)
        sec.left_margin, sec.right_margin = Cm(3), Cm(1.5)
        sec.top_margin = sec.bottom_margin = Cm(2)
        sec.footer_distance = Cm(0.8)
        sec.different_first_page_header_footer = True
        styles = self.doc.styles
        standard = styles["Normal"]
        font(standard)
        f = standard.paragraph_format
        f.first_line_indent = Cm(1.25)
        f.line_spacing = 1.5
        f.space_before = f.space_after = Pt(0)
        f.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        f.widow_control = True
        for level in range(1, 4):
            st = styles[f"Heading {level}"]
            font(st, bold=True)
            st.paragraph_format.space_before = Pt(9 if level > 1 else 0)
            st.paragraph_format.space_after = Pt(0)
            st.paragraph_format.first_line_indent = Cm(1.25)
            st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            st.paragraph_format.keep_with_next = True
            st.paragraph_format.page_break_before = level == 1
            st.paragraph_format.line_spacing = 1.5
        for name, size in (("Report Caption", 14), ("Report Code", 10), ("Report Table", 12)):
            st = styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
            st.base_style = standard
            font(st, size)
            st.paragraph_format.first_line_indent = Cm(0)
            st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            st.paragraph_format.line_spacing = 1 if size < 14 else 1.5
        for level in range(1, 4):
            st = styles.add_style(f"TOC {level}", WD_STYLE_TYPE.PARAGRAPH)
            st.base_style = standard
            font(st)
            st.paragraph_format.first_line_indent = Cm(0)
            st.paragraph_format.left_indent = Cm((level - 1) * .50)
            st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            st.paragraph_format.tab_stops.add_tab_stop(Cm(16.5), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
        footer = sec.footer.paragraphs[0]
        footer.paragraph_format.first_line_indent = Cm(0)
        footer.paragraph_format.right_indent = Cm(1.5)
        footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
        field = node("fldSimple", instr="PAGE")
        footer._p.append(field)
        sec.first_page_footer.paragraphs[0].text = ""
        self.doc.settings.element.append(node("updateFields", val="true"))
        self.doc.core_properties.title = TITLE
        self.doc.core_properties.author = "Кривощапов Сергей Владиславович"
        self.doc.core_properties.subject = "Курсовая работа по дисциплине «Базы данных». Вариант 31."

    def cover(self):
        def center(t, before=0, bold=False):
            p = self.doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.first_line_indent = Cm(0)
            p.paragraph_format.space_before = Pt(before)
            p.add_run(t).bold = bold

        center("МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РФ")
        center("ФЕДЕРАЛЬНОЕ ГОСУДАРСТВЕННОЕ БЮДЖЕТНОЕ\nОБРАЗОВАТЕЛЬНОЕ УЧРЕЖДЕНИЕ ВЫСШЕГО ОБРАЗОВАНИЯ")
        center("«НОВОСИБИРСКИЙ ГОСУДАРСТВЕННЫЙ\nТЕХНИЧЕСКИЙ УНИВЕРСИТЕТ»")
        center("Кафедра автоматизированных систем управления", 10)
        center("ОТЧЁТ\nпо КУРСОВОЙ РАБОТЕ", 65, True)
        center(TITLE, 12, True)
        center("по дисциплине «Базы данных»", 8)
        center("Вариант 31", 0)
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(30)
        p.paragraph_format.first_line_indent = Cm(0)
        tab = self.doc.add_table(rows=1, cols=2)
        tab.autofit = False
        for i, (w, text) in enumerate([
            (8.7, "Выполнил\nСтудент гр. АВТ-414, АВТФ\nКривощапов Сергей Владиславович\n\n«___» ____________ 2026 г.\n_______________________\nПодпись"),
            (7.8, "Проверил\nАссистент каф. АСУ\nАнтонянц Егор Николаевич\n\n«___» ____________ 2026 г.\n_______________________\nПодпись"),
        ]):
            tab.columns[i].width = Cm(w)
            cell = tab.cell(0, i)
            cell.width = Cm(w)
            cell.text = text
            c = cell.paragraphs[0]
            c.paragraph_format.first_line_indent = Cm(0)
            c.paragraph_format.line_spacing = 1.3
            c.alignment = WD_ALIGN_PARAGRAPH.LEFT
        center("Новосибирск 2026", 39)

    def p(self, text):
        return self.doc.add_paragraph(text)

    def paragraphs(self, text):
        for paragraph in text.strip().split("\n\n"):
            self.p(paragraph.replace("\n", " "))

    def structural(self, title, include=True):
        p = self.doc.add_paragraph(title, "Heading 1" if include else "Normal")
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.page_break_before = True
        p.runs[0].bold = True
        return p

    def heading(self, level, title, new_page=False):
        p = self.doc.add_paragraph(title, f"Heading {level}")
        if new_page:
            p.paragraph_format.page_break_before = True
        return p

    def toc(self):
        p = self.doc.add_paragraph()
        p.paragraph_format.first_line_indent = Cm(0)
        r = p.add_run()
        r._r.append(node("fldChar", fldCharType="begin"))
        instruction = node("instrText")
        instruction.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        instruction.text = ' TOC \\o "1-3" \\h \\z \\u '
        r._r.append(instruction)
        r._r.append(node("fldChar", fldCharType="separate"))
        placeholder = node("t")
        placeholder.text = "Обновите оглавление"
        r._r.append(placeholder)
        r._r.append(node("fldChar", fldCharType="end"))

    def list(self, items, numbered=False):
        for i, text in enumerate(items, 1):
            self.p(f"{i}) {text}" if numbered else f"– {text}")

    def figure(self, path, caption, relation, appendix=False, width=16.5):
        if appendix:
            self.appendix_figures += 1
            number = f"А.{self.appendix_figures}"
        else:
            self.figures += 1
            number = str(self.figures)
        intro = self.p(f"На рисунке {number} {relation}")
        intro.paragraph_format.keep_with_next = True
        path = ASSETS / path
        with Image.open(path) as im:
            width = min(width, 15.8 * im.width / im.height)
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.keep_with_next = True
        p.add_run().add_picture(str(path), width=Cm(width))
        p = self.doc.add_paragraph(f"Рисунок {number} – {caption}", "Report Caption")
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER

    def table(self, title, headers, rows, widths, reference=None, new_page=False):
        self.tables += 1
        para = self.p(reference or f"В таблице {self.tables} приведено описание.")
        if new_page:
            para.paragraph_format.page_break_before = True
        para.paragraph_format.keep_with_next = True
        heading = self.doc.add_paragraph(f"Таблица {self.tables} – {title}", "Report Caption")
        heading.paragraph_format.keep_with_next = True
        table = self.doc.add_table(rows=0, cols=len(headers))
        table.style = "Table Grid"
        table.autofit = False
        for cell, width in zip(table.columns, widths):
            cell.width = Cm(width)
        full = [headers, *rows]
        for i, fields in enumerate(full):
            row = table.add_row()
            props = row._tr.get_or_add_trPr()
            props.append(node("cantSplit"))
            if i == 0:
                props.append(node("tblHeader", val="true"))
            for j, text in enumerate(fields):
                cell = row.cells[j]
                cell.width = Cm(widths[j])
                p = cell.paragraphs[0]
                p.style = "Report Table"
                p.paragraph_format.keep_with_next = i < len(full) - 1
                p.add_run(str(text)).bold = i == 0

    def listing(self, filename, start, end):
        lines = (ROOT / filename).read_text().splitlines()
        self.p(f"Файл {filename}. Фрагмент строк {start}–{end}.")
        for index, text in enumerate(lines[start - 1:end], start):
            p = self.doc.add_paragraph(style="Report Code")
            p.add_run(f"{index:03d}  {text.replace(chr(9), '    ')}")


def clauses(s):
    depth = 0
    start = 0
    quoted = False
    for i, ch in enumerate(s):
        if ch == "'":
            quoted = not quoted
        if not quoted:
            depth += (ch == "(") - (ch == ")")
            if depth == 0 and ch == ",":
                yield " ".join(s[start:i].split())
                start = i + 1
    yield " ".join(s[start:].split())


DESCRIPTIONS = {
    "city": "Города", "educational_institution": "Учебные заведения", "classroom": "Аудитории",
    "position": "Должности", "structural_unit": "Подразделения", "workplace": "Места работы",
    "academic_degree": "Учёные степени", "study_group": "Учебные группы", "specialty": "Специальности",
    "faculty": "Факультеты", "participant": "Участники", "master_class": "Мастер-классы",
    "teacher": "Преподаватели", "volunteer": "Волонтёры", "participant_preference": "Предпочтения",
    "master_class_classroom": "Аудитории мастер-классов", "master_class_teacher": "Преподаватели мастер-классов",
    "teacher_academic_degree": "Степени преподавателей", "master_class_volunteer": "Волонтёры мастер-классов",
    "participant_assignment": "Результаты распределения", "participant_consent": "Сканы согласий",
    "app_user": "Прикладные учётные записи", "menu": "Пункты меню", "role_permission": "Права ролей",
}

FIELD_NAMES = {
    "id": "Идентификатор", "name": "Название", "room_number": "Обозначение аудитории",
    "organization_type": "Тип организации", "organization_name": "Название организации",
    "last_name": "Фамилия", "first_name": "Имя", "middle_name": "Отчество", "school_grade": "Класс обучения",
    "email": "Электронная почта", "phone": "Телефон", "participation_format": "Формат участия",
    "consent_url": "Адрес согласия", "dictation_score": "Балл диктанта", "prize_name": "Приз",
    "certificate_type": "Вид сертификата", "description": "Описание", "target_age": "Целевой возраст",
    "max_participants": "Вместимость", "event_date": "Дата проведения", "event_format": "Формат занятия",
    "stream_url": "Адрес трансляции", "academic_title": "Учёное звание", "course_number": "Курс",
    "priority": "Приоритет", "assigned_at": "Время расчёта", "filename": "Имя файла", "content": "Байты файла",
    "username": "Логин PostgreSQL", "role_code": "Код прикладной роли", "active": "Активность профиля",
    "caption": "Подпись пункта", "module": "Имя библиотеки", "handler": "Тип обработчика",
    "entity_name": "Код объекта", "display_order": "Порядок сортировки",
    "can_read": "Чтение", "can_create": "Добавление", "can_update": "Изменение", "can_delete": "Удаление",
}

CHECKS = {
    "school_grade": "Диапазон 1–11", "dictation_score": "Неотрицательный балл",
    "participation_format": "offline или online", "event_format": "offline или online",
    "certificate_type": "participant, winner или prize_winner", "priority": "Диапазон 1–5. 1 — высший приоритет",
    "target_age": "Целое число больше 0", "course_number": "Целое число больше 0",
    "max_participants": "Больше 0 при наличии", "stream_url": "Обязателен для онлайн-формата",
    "content": "PDF, JPEG или PNG при загрузке. До 8 МиБ", "active": "По умолчанию true",
    "display_order": "По умолчанию 0", "assigned_at": "По умолчанию now()",
    "role_code": "Код одной из восьми прикладных ролей",
}


def read_dictionary():
    ordered = ("schema.sql", "functions.sql", "bootstrap_app.sql")
    for filename in ordered:
        text = (ROOT / "sql" / filename).read_text()
        for match in re.finditer(
            r"CREATE TABLE (?:IF NOT EXISTS )?([\w.]+)\s*\((.*?)\n\);", text, re.S | re.I
        ):
            full, definition = match.groups()
            name = full.rsplit(".", 1)[-1]
            fields = list(clauses(definition))
            primary = set()
            for column in fields:
                key = re.fullmatch(r"PRIMARY KEY\s*\((.+)\)", column, re.I)
                if key:
                    primary.update(x.strip() for x in key[1].split(","))
                elif "PRIMARY KEY" in column.upper():
                    primary.add(column.split()[0])
            rows = []
            for column in fields:
                m = re.match(
                    r"(\w+)\s+(bigint|integer|smallint|timestamptz|varchar(?:\(\d+\))?|numeric\(\d+\s*,\s*\d+\)|boolean|text|bytea|date)", column, re.I
                )
                if not m:
                    continue
                field, kind = m.groups()
                reference = re.search(r"REFERENCES\s+([\w.]+)\s*\((\w+)\)", column, re.I)
                fk = reference is not None
                required = field in primary or "NOT NULL" in column.upper()
                keys = "/".join((["PK"] if field in primary else []) + (["FK"] if fk else [])) or "—"
                info = []
                if fk:
                    info.append(f"{reference[1]}({reference[2]})")
                if "GENERATED ALWAYS" in column:
                    info.append("Автоматический номер")
                if "UNIQUE" in column:
                    info.append("Уникальное значение")
                if "ON DELETE CASCADE" in column:
                    info.append("Каскадное удаление")
                if field in CHECKS:
                    info.append(CHECKS[field])
                elif "DEFAULT false" in column:
                    info.append("По умолчанию false")
                label = FIELD_NAMES.get(field)
                rows.append((keys, field, kind.upper(), "Да" if required else "Нет", ". ".join(([label] if label else []) + info) or "—"))
            yield name, rows


def set_up_report(r, pages):
    r.cover()
    r.structural("РЕФЕРАТ", include=False)
    summary = r.p(f"Отчёт {pages} с., 20 рис., 32 табл., {len(SOURCES)} источн., 2 прил.")
    r.p("ПРОФОРИЕНТАЦИЯ, БАЗА ДАННЫХ, МАСТЕР-КЛАСС, РОЛЕВОЙ ДОСТУП, POSTGRESQL, РАСПРЕДЕЛЕНИЕ УЧАСТНИКОВ, АНАЛИТИКА")
    r.paragraphs("""
    Объект исследования — организация профориентационного мероприятия университета. Предмет исследования — модель хранения данных о его участниках, мастер-классах, предпочтениях, результатах цифрового диктанта и правах сотрудников.

    Цель работы — освоить принципы проектирования базы данных, интеграции приложения с системой управления базами данных и разработки графического интерфейса. В ходе работы сформирована схема варианта 31, разработаны экранные формы и ролевая модель, реализованы документы, распределение участников и аналитика.

    Применены методы анализа требований, моделирования сущностей и связей, нормализации отношений, разработки реляционных запросов и функционального тестирования. Получено настольное приложение CareerEvent с клиентом Go/Wails, базой PostgreSQL и динамическими модулями. На данных лабораторной работы проверены сценарии регистрации, разграничения доступа, редактирования и расчёта назначений.
    """)
    r.structural("СОДЕРЖАНИЕ", include=False)
    r.toc()
    r.structural("ВВЕДЕНИЕ")
    r.paragraphs("""
    Университетские профориентационные мероприятия объединяют школьников, преподавателей, организаторов и волонтёров. Ручное ведение параллельных списков затрудняет поиск последних изменений, проверку вместимости аудиторий и подготовку согласованных отчётов. Одна реляционная база позволяет поддерживать ссылки между записью школьника, его приоритетами, расписанием и итоговым назначением.

    Объект исследования — организация профориентационного мероприятия НГТУ. Предмет исследования — данные регистрации, предпочтения участников, результаты распределения и правила доступа к ним. Границы задачи определены вариантом 31 [1]. Для проектирования выделены сущности предметной области, а для испытаний подготовлен набор контрольных данных.

    Цель работы — разработать настольное приложение с графическим интерфейсом и ролевым доступом к PostgreSQL, освоив проектирование базы, интеграцию с СУБД и реализацию пользовательских сценариев.
    """)
    r.list([
        "Уточнить предметную область, форматы входных и выходных данных.",
        "Описать концептуальную и логическую модели, составить словарь данных.",
        "Реализовать формы, отчёты, расчёт назначений и аналитические графики с учётом ролей.",
        "Проверить корректные и ошибочные сценарии, подготовить руководство и комплект для Windows.",
    ], numbered=True)
    r.p("Использованы анализ требований, ER-моделирование, нормализация, SQL-проектирование, алгоритмы потоков в графе и функциональное тестирование.")
    return summary


def analysis(r):
    r.heading(1,"1 Анализ предметной области")
    r.heading(2,"1.1 Описание предметной области")
    r.heading(3,"1.1.1 Организация мероприятия")
    r.paragraphs("""
    Профориентационное мероприятие помогает школьникам познакомиться с содержанием образовательных программ через мастер-классы НГТУ [1]. Организатор формирует программу, назначает даты, распределяет помещения и согласует состав преподавателей и волонтёров. Название мастер-класса должно быть уникальным. В карточке также фиксируются содержание занятия, целевая аудитория, формат и параметры проведения.

    Очный мастер-класс ограничен числом мест. Координатор указывает плановую вместимость и устанавливает связи с аудиториями. Каждый мастер-класс может быть связан с несколькими аудиториями, преподавателями и волонтёрами. Каждую из этих связей можно создать и удалить отдельно, сохраняя исходные карточки. Для онлайн-занятия в базе хранится адрес трансляции, который требуется при сохранении карточки с форматом онлайн.

    Преподаватель описывается фамилией, именем, отчеством, должностью, подразделением, организацией и учёным званием. Учёные степени образуют отдельный справочник. Связь между степенью и преподавателем учитывает случаи нескольких степеней у одного сотрудника. Волонтёр описывается фамилией, именем, отчеством, курсом, группой, специальностью и факультетом. В таблицах связей исключаются повторные назначения одной и той же пары объектов.

    Организатору на рабочем месте время от времени нужно уточнять список аудиторий или учебных групп. Вынесение повторяющихся сведений в справочники позволяет отражать исправление названия сразу во всех связанных карточках. Читаемые подписи помогают выбирать нужную запись и искать по ней в основной таблице. При удалении записи определяется, какие ссылки препятствуют удалению и какие строки связи удаляются каскадно.
    """)
    r.heading(3,"1.1.2 Регистрация школьников и предпочтения",True)
    r.paragraphs("""
    Регистратор заводит карточку участника. В системе отдельно хранятся фамилия, имя и отчество, класс обучения, город, учебное заведение, электронная почта и номер телефона. Участник выбирает очный или дистанционный формат. Электронная почта и номер телефона используются для связи, а ограничения уникальности помогают выявлять повторные регистрации. Город и школа выбираются из справочников.

    Для работы с персональными данными карточка предусматривает ссылку на скан согласия. При наличии файла регистратор может прикрепить PDF, JPEG или PNG к сохранённой карточке. Двоичное содержимое хранится в PostgreSQL, связано с единственным участником и удаляется при удалении его карточки. Значения исходной учебной базы используют демонстрационные адреса. Права на добавление и извлечение файлов ограничены профилями с доступом к редактированию участника.

    Предпочтения выражаются приоритетами по шкале от 1 до 5, где 1 является наивысшим приоритетом. Таблица предпочтений содержит ровно одну запись для каждой сохранённой пары «участник — мастер-класс». Участнику назначается максимум один мастер-класс, формат которого совпадает с его форматом участия. При недостатке мест алгоритм сначала стремится распределить максимально возможное число участников, а затем минимизирует сумму назначенных приоритетов.

    Для расчёта назначения отбираются предпочтения, для которых формат участия совпадает с форматом занятия. Участники, для которых подходящего места нет, остаются без назначения и учитываются в сводке. У очного занятия без заданной вместимости число доступных мест при расчёте равно нулю. Для онлайн-занятий лимит аудитории при распределении не применяется.
    """)
    r.heading(3,"1.1.3 Диктант, отчёты и аналитика",True)
    r.paragraphs("""
    Цифровой диктант даёт ещё один набор результатов для участников мероприятия. В карточке школьника можно хранить набранный балл, приз и тип сертификата. Для приглашённых, у которых результат не зафиксирован, поля остаются пустыми. Наличие значения балла определяет включение строки в ведомость, при этом оценка 0 считается корректным результатом.

    Для сотрудников требуется получать реестр участников, расписание занятий, список преподавателей по мастер-классам, предпочтения, ведомость диктанта и назначения. Формы экспортируются в CSV, который открывается в табличном редакторе. Подготовка показателей по запросу обращается к актуальным данным и уменьшает расхождения между рабочим списком и выгрузкой.

    Руководитель использует аналитическую панель при планировании: сравнивает число участников по городам, очный и онлайн-форматы, распределение баллов диктанта, загрузку расписания и интерес к занятиям. Даты в варианте относятся к мастер-классам. Поэтому период применяется к расписанию, популярности и приоритетам мастер-классов. Показатели форматов участия, городов и баллов строятся по всей базе.

    Приложение предназначено для сотрудников мероприятия, а публичная самостоятельная регистрация в нём создаёт техническую учётную запись с правом просмотра каталога занятий. Карточка школьника и логин оператора образуют разные сущности. Привилегированные профили назначаются при настройке базы. Выдача сертификатов внешней системой НГТУ и отправка приглашений по электронной почте остаются за пределами учебного фрагмента.
    """)
    r.heading(2,"1.2 Шаблоны входных и выходных данных",True)
    r.table("Входные и выходные данные системы",["Сценарий","Входные данные","Выходные данные"],[
        ("Учётная запись","Логин и пароль. Действующий и новый пароли при замене","Результат входа или регистрации, пункты меню роли"),
        ("Карточка участника","Контакты, класс, город, школа, формат, согласие","Строка участника, скан, сообщение об ошибке"),
        ("Мастер-классы","Название, формат, дата, вместимость, связи, приоритеты","Расписание, таблицы связей, назначения"),
        ("Диктант","Балл, приз, тип сертификата","Ведомость с результатами"),
        ("Документы","Шаблон или одиночный SQL-запрос","Таблица результата, CSV"),
        ("Аналитика","Дата начала и дата окончания периода","Шесть графиков, PNG или PDF"),
    ],[3.2,6.6,6.7],"В таблице 1 приведены источники и результаты основных операций.")
    r.figure("report-diagrams/01-context.png","Контекстная диаграмма DFD","показаны информационные потоки между CareerEvent и пользовательскими группами.")
    r.figure("report-diagrams/02-dfd.png","Диаграмма потоков данных первого уровня","показано взаимодействие прикладных процессов с хранилищами. Стрелки обозначают передачу данных.")
    r.heading(2,"1.3 Проектирование ролевой модели системы",True)
    r.paragraphs("""
    Ролевая модель включает пять функциональных ролей: руководитель, координатор, регистратор, волонтёр и преподаватель. Администратор приложения наследует прикладные права руководителя. Наблюдатель имеет доступ на чтение к рабочим данным, за исключением двоичного содержимого согласий. После самостоятельной регистрации выдаётся роль каталога. Права PostgreSQL [2] служат вторым уровнем контроля после прикладной проверки меню и операции.
    """)
    r.table("Права на основные таблицы",["Объект","Рук. / адм.","Коорд.","Рег.","Вол. / преп.","Набл.","Нов."],[
        ("Участники","CRUD","—","CRUD","R","R","—"),("Мастер-классы","CRUD","CRUD","—","R","R","R"),
        ("Преподаватели","CRUD","CRU","—","R","R","—"),("Волонтёры","CRUD","CRUD","—","—","R","—"),
        ("Предпочтения","CRUD","—","—","—","R","—"),("Назначения","CRUD","—","—","—","R","—"),
        ("Сканы согласий","CRUD","—","CRUD","—","—","—")
    ],[4.1,2.7,2.0,1.65,2.5,1.7,1.85],"В таблице 2 приведены права на основные таблицы. C — добавление, R — чтение, U — изменение, D — удаление. Тире означает отсутствие прав.")
    r.table("Права на справочники и таблицы связей",["Объект","Рук. / адм.","Коорд.","Рег.","Вол. / преп.","Набл.","Нов."],[
        ("Города","CRUD","—","R","R","R","—"),("Учебные заведения","CRUD","—","CRUD","R","R","—"),
        ("Аудитории","CRUD","R","—","R","R","—"),("Должности, подразделения, места работы","CRUD","R","—","—","R","—"),
        ("Группы, специальности, факультеты","CRUD","R","—","—","R","—"),("Учёные степени","CRUD","—","—","—","R","—"),
        ("Связь занятия с аудиторией","CRUD","R","—","R","R","—"),("Связь занятия с преподавателем","CRUD","R","—","—","R","—"),
        ("Связи преподавателя со степенью и занятия с волонтёром","CRUD","—","—","—","R","—"),
<<<<<<< HEAD
    ],[4.1,2.7,2.0,1.65,2.5,1.7,1.85],"В таблице 3 перечислены операции со справочниками и таблицами связей. Права совпадают с выданными привилегиями PostgreSQL.")
    r.p("Из ЛР5 сохранён запрет удаления преподавателя координатором и право координатора вызывать функцию count_first_priority. Волонтёр эту функцию вызывать не может. Пункт «Аналитика» доступен руководителю, администратору и наблюдателю. Пересчёт назначений доступен руководителю и администратору.")
=======
    ],[4.1,2.7,2.0,1.65,2.5,1.7,1.85],"В таблице 3 перечислены операции со справочниками и таблицами связей. Права совпадают с выданными привилегиями PostgreSQL.",new_page=True)
    r.p("Координатор может вызвать функцию count_first_priority. Удаление карточек преподавателей разрешено руководителю и администратору. Пункт «Аналитика» доступен руководителю, администратору и наблюдателю. Пересчёт назначений доступен руководителю и администратору.")
>>>>>>> 2056515 (Present the coursework report as a standalone project)


def design(r):
    r.heading(1,"2 Проектирование архитектуры системы")
    r.heading(2,"2.1 Моделирование структур данных")
    r.heading(3,"2.1.1 Концептуальная модель")
<<<<<<< HEAD
    r.p("Базовые сущности варианта — участник, мастер-класс, преподаватель, волонтёр и классификаторы [1, 2]. Для согласия предусмотрена связь «один к нулю или одному». Предпочтения образуют связь «многие ко многим» с атрибутом приоритета. Назначение относится к одному мастер-классу и появляется у участника по итогам расчёта.")
    r.figure("report-diagrams/03-concept.png","Концептуальная модель мероприятия","показаны основные сущности и кратности связей.")
    r.heading(3,"2.1.2 Логическая модель")
    r.p("Из исходной схемы сохранены 19 таблиц предметной области. Две дополнительные таблицы хранят назначения и сканы. В схеме app_meta хранятся прикладные роли, доступные пункты меню и профиль учётной записи. Стрелки на логических схемах направлены от внешнего ключа к таблице, на которую он ссылается.")
    r.figure("report-diagrams/04-logical.png","Логическая модель участников и назначений","показаны ключи карточек участников, предпочтений, согласий и назначений.")
    r.figure("report-diagrams/05-logical-staff.png","Логическая модель ресурсов мастер-классов","показаны таблицы связей преподавателей, волонтёров и аудиторий.")
    r.p("Атомарные значения сведений об участнике и разнесение множественных связей обеспечивают первую нормальную форму. В таблице предпочтений приоритет зависит от всей комбинации participant_id и master_class_id, что соответствует второй нормальной форме. Сведения о городе, школе, должности и факультете вынесены в самостоятельные отношения. Названия справочников зависят от их собственных идентификаторов, что устраняет транзитивные зависимости в рабочих карточках и обеспечивает третью нормальную форму.")
=======
    r.p("Концептуальная схема связывает участников с городами и учебными заведениями, а мастер-классы с аудиториями, преподавателями и волонтёрами. На ней также показано, как преподаватели и волонтёры связаны со справочниками.")
    r.figure("report-diagrams/lab2-image2.png","Концептуальная модель предметной области","представлены сущности и связи предметной области варианта 31.")
    r.heading(3,"2.1.2 Логическая модель",True)
    r.p("В логической модели базы данных показаны отношения, их атрибуты и связи по ключам. Связи между мастер-классом и его ресурсами вынесены в отдельные промежуточные отношения. Предпочтение участника связывает его с мастер-классом и содержит приоритет.")
    r.figure("report-diagrams/lab2-image3.png","Логическая модель базы данных","представлена схема отношений и ключей.",max_height=19.2)
    r.p("Атомарность атрибутов обеспечивает первую нормальную форму. В реализованном отношении предпочтений приоритет зависит от полной пары ключей участника и мастер-класса, что соответствует второй нормальной форме. Сведения о городе, школе, должности и факультете выделены в отдельные отношения. Это устраняет транзитивные зависимости в карточках и обеспечивает третью нормальную форму.")
    r.heading(3,"2.1.3 Физическая модель и её реализация")
    r.p("Физическая модель базы данных определяет таблицы, типы и связи в PostgreSQL. У каждой таблицы предметной области свой первичный ключ SERIAL. Для внешних ключей и номера аудитории используется INTEGER. Перечислимые значения определены именованными типами ENUM. Для результата цифрового диктанта используется DOUBLE PRECISION.")
    r.figure("report-diagrams/lab4-image2.png","Физическая модель базы данных","показаны таблицы, поля, типы и ключи варианта 31.")
    r.p("Девятнадцать таблиц описывают предметную область. Таблица participant_assignment хранит результаты распределения, participant_consent хранит сканы согласий. Схема app_meta содержит прикладные учётные записи, меню и права ролей.")
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    r.heading(2,"2.2 Описание структуры таблиц",True)
    r.p("В словаре использованы обозначения PK для первичного ключа и FK для внешнего ключа. Прикладная таблица app_user связывает имя пользователя PostgreSQL с ролью. Проверочные значения SCRAM-SHA-256 хранятся в системном каталоге pg_authid, доступном администратору СУБД.")
    for name, rows in read_dictionary():
        table_id = r.tables + 1
        r.table(f"Сущность «{DESCRIPTIONS[name]}» ({name})",
                ["Ключ","Наименование","Тип и размер","Обяз. поле","Примечания"],rows,
                [1.55,4.45,2.5,1.65,6.35],
                f"В таблице {table_id} приведены поля сущности «{DESCRIPTIONS[name]}».")
    r.heading(2,"2.3 Спецификация программного продукта",True)
    r.heading(3,"2.3.1 Функциональные требования")
    r.list([
        "Окно входа и регистрации содержит поля логина и пароля. После входа открывается список доступных таблиц.",
        "Для доступных справочников и основных таблиц поддерживаются CRUD, поиск по столбцам, сортировка и постраничный просмотр.",
        "В документах доступны SQL-шаблоны, ручной ввод SELECT или WITH, таблица результата и экспорт CSV.",
        "Аналитика показывает шесть графиков, поддерживает фильтр по датам, обновление и сохранение PNG или PDF.",
        "В справке есть руководство и сведения о программе. В меню «Разное» есть три настройки, смена пароля и выход.",
        "Алгоритм назначения учитывает приоритеты, формат участия и вместимость очных мастер-классов.",
    ])
    r.heading(3,"2.3.2 Нефункциональные требования")
    r.paragraphs("""
    Зависимые записи защищаются ограничениями PostgreSQL. SQL для поиска и редактирования параметризован. Запрос отчёта выполняется в транзакции READ ONLY с лимитом 5 секунд на выполнение в СУБД и выдачей до 5000 строк. Результат хеширования пароля хранится средствами SCRAM-SHA-256. Формы выдают сообщения валидации, а операции входа, записи и назначения отражаются в локальном журнале без паролей и текстов запросов.

    Предусмотрены Linux x86-64 с WebKitGTK 4.1 и Windows x64 с Microsoft Edge WebView2. Клиент и сервер PostgreSQL могут быть запущены на одном компьютере. Команды создания и обновления установки приведены в приложении А.
    """)
    r.heading(3,"2.3.3 Компоненты и связи")
<<<<<<< HEAD
    r.p("Wails связывает графический интерфейс и экземпляр DesktopApp [4]. Контроллер передаёт именованные операции сервису Go. Сервис управляет сеансом PostgreSQL, проверяет права и загружает динамические модули. Модули обмениваются данными с сервисом через JSON, передаваемый по C ABI. Выделенная модулем строка освобождается вызовом ModuleFree.")
=======
    r.p("Данные предметной области и права ролей хранятся в PostgreSQL [2]. Wails связывает графический интерфейс и экземпляр DesktopApp [3]. Контроллер передаёт именованные операции сервису Go. Сервис управляет сеансом PostgreSQL, проверяет права и загружает динамические модули. Модули обмениваются данными с сервисом через JSON, передаваемый по C ABI. Выделенная модулем строка освобождается вызовом ModuleFree.")
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    r.figure("report-diagrams/06-architecture.png","Архитектура CareerEvent","представлены компоненты интерфейса, прикладной логики, PostgreSQL и файловых операций.")
    r.figure("report-diagrams/07-uml.png","UML-диаграмма прикладных типов","показаны отношения между контроллером, сервисом, соединением и библиотеками.")


def implementation(r):
    r.heading(1,"3 Выбор программных средств разработки")
    r.paragraphs("""
    Для хранения данных выбран PostgreSQL 17 [2]. СУБД поддерживает внешние ключи, транзакции, представления, серверные роли и SCRAM-SHA-256. Для проверки применяется psql. Привилегии и исходные записи поставляются SQL-скриптами.

<<<<<<< HEAD
    Wails запускает встроенный веб-интерфейс средствами системного WebView и передаёт вызовы функциям Go [4]. Go компилирует исполняемый файл и библиотеки в режиме c-shared [5]. PostgreSQL-клиент pgx обеспечивает расширенный протокол и передачу параметров [6]. Прежняя зависимость клиента от установленной libpq заменена драйвером Go. cgo сохраняется в динамических библиотеках. Для их кросс-сборки с Arch используется совместимый компилятор MinGW-w64.

    TypeScript применяется для обработки форм и типизации объектов [7]. Визуализации строятся средствами Canvas API [8]. Скомпилированный JavaScript, стили и иллюстрации справки встраиваются в бинарный файл. Для сборки исходников используются Node.js, npm и Make. В качестве среды редактирования подходит Visual Studio Code с расширениями Go и TypeScript. Compose используется для воспроизводимого запуска PostgreSQL [9]. На Windows предусмотрен вариант с локальными бинарными файлами PostgreSQL.
    """)
=======
    Wails запускает встроенный веб-интерфейс средствами системного WebView и передаёт вызовы функциям Go [3]. Go компилирует исполняемый файл и библиотеки в режиме c-shared [4]. PostgreSQL-клиент pgx обеспечивает расширенный протокол и передачу параметров [5]. cgo сохраняется в динамических библиотеках. Для их кросс-сборки с Arch используется совместимый компилятор MinGW-w64.

    TypeScript применяется для обработки форм и типизации объектов [6]. Визуализации строятся средствами Canvas API [7]. Скомпилированный JavaScript, стили и иллюстрации справки встраиваются в бинарный файл. Для сборки исходников используются Node.js, npm и Make. В качестве среды редактирования подходит Visual Studio Code с расширениями Go и TypeScript. Compose используется для воспроизводимого запуска PostgreSQL [8]. Excelize формирует файлы XLSX средствами Go [9]. На Windows предусмотрен вариант с локальными бинарными файлами PostgreSQL.
    """)
    r.p("Для выбора среды сопоставлены архитектура клиентской части, интеграция с PostgreSQL и поставка динамических модулей. В исследовании П. Косасиха и М. Энгеля сравниваются показатели Tauri и Electron [10]. Эти системы показывают два способа поставки веб-интерфейса: с собственной средой Chromium и с системным WebView. Сопоставление приведено в таблице " + str(r.tables + 1) + ".")
    r.table("Сравнение средств разработки настольного интерфейса",["Средство","Язык и модель UI","Применимость к варианту 31"],[
        ("Electron [11]", "JavaScript/TypeScript, Chromium и Node.js", "Единый движок отображения на разных ОС. Сборка включает среду исполнения. Вызов модулей Go требует отдельной интеграции."),
        ("Tauri [12]", "Rust и системный WebView", "Использует системный WebView. Сервис и интерфейс взаимодействуют через команды Rust."),
        ("PySide6 [13]", "Python с виджетами Qt", "Готовые диалоги и табличные виджеты. Для поставки нужен Python/Qt. Модули Go потребовали бы отдельного интерфейса вызова."),
        ("Wails [3]", "Go и TypeScript в системном WebView", "Доступ к сервису PostgreSQL через функции Go и загрузка SO/DLL через C ABI. Веб-формы и Canvas используют общие исходники на обеих ОС."),
    ],[2.8,4.45,9.25])
    r.p("Для редактирования и отладки выбран Visual Studio Code с расширением Go [14]. В редакторе доступны переход к объявлениям и запуск тестов, а сборка проверяется командами Make и npm.")
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    r.table("Средства разработки и запуска",["Средство","Назначение"],[
        ("Go 1.23+ и Wails 2.10.2","Сервис, оконное приложение и мост взаимодействия"),
        ("PostgreSQL 17 и pgx 5.7.6","Хранение, аутентификация, транзакции и запросы"),
        ("TypeScript 5.9.3, HTML, CSS, Canvas","Формы, таблицы, оформление и графики"),
        ("MinGW-w64, GCC и Make","Воспроизводимая сборка DLL, SO и приложения"),
        ("Docker Compose, psql","Начальная настройка, проверка SQL и запуск СУБД"),
    ],[6.15,10.35],f"Роль средств разработки показана в таблице {r.tables+1}.")
    r.heading(1,"4 Разработка информационной системы")
    r.heading(2,"4.1 Пользовательские сценарии")
    r.paragraphs("""
    При запуске открывается компактная форма из двух полей. Вкладка регистрации использует те же поля. Недопустимые логины и слабые пароли отклоняются, успешное создание записи возвращает пользователя к экрану входа. При входе PostgreSQL проверяет учётные данные. Сервис считывает роль и возвращает доступное меню. После входа окно увеличивается и отображает список таблиц.

    Справочники открываются в отдельном модальном диалоге. Слева расположен список доступных объектов, справа — таблица, поиск и действия по записи. Внешние ключи показываются под читаемыми названиями и выбираются из списка. Системный идентификатор формируется PostgreSQL. В форме используются начальные значения полей формата, класса, курса и приоритета. Перед удалением нужно подтвердить выбранное действие в диалоге.

    В разделе «Документы» выбор шаблона заполняет редактор запроса. Допускается изменить SQL или ввести свой запрос. По команде «Выполнить» выводятся столбцы и строки. При пустом ответе интерфейс показывает заголовки результата и сообщение об отсутствии строк. Ошибка синтаксиса или доступа отображается под редактором. Экспорт сохраняет таблицу в CSV с UTF-8 BOM для работы с электронными таблицами.

    В аналитике оператор выбирает начало и конец периода. Графики пересчитываются по команде «Применить» или «Обновить» и каждые 15 секунд при открытой странице. PNG сохраняет текущее изображение выбранного графика. Настройки темы, размера текста и плотности таблиц хранятся локально. Актуальный интерфейс и последовательность действий приведены в приложении А.
    """)
    r.heading(2,"4.2 Алгоритмы и обработка ошибок")
    r.heading(3,"4.2.1 Авторизация и работа с таблицами")
    r.paragraphs("""
    Регистрация выполняется функцией app_meta.register_account от имени ограниченной учётной записи карьерного приложения. Функция проверяет параметры, создаёт LOGIN с правами event_registered и добавляет строку app_meta.app_user в рамках одного вызова. Роль владельца функции предоставляет ровно тот доступ к созданию записей, который нужен для вызова с этими параметрами. Пункты меню выбираются по session_role и role_permission.

    Перед CRUD выполняются прикладная проверка разрешения и проверка привилегии PostgreSQL. Имена полей берутся из системного каталога и экранируются. Значения передаются через параметры. Поиск использует подстроку в текстовом представлении каждого столбца, включая доступные подписи внешних ключей. Сортировка по подписи связанного объекта дополняется первичным ключом для устойчивой постраничной выдачи. UPDATE и DELETE используют полный первичный ключ, включая составные ключи таблиц связей.

    Новый пароль проверяется по правилам длины и состава. Действующий пароль проверяется новым подключением к PostgreSQL. Именно через это подключение выполняется смена SCRAM-пароля. До подтверждения старого пароля профиль не изменяется. События входа, выхода, записи, ошибочных операций, замены пароля и распределения фиксируются в журнале.
    """)
    r.heading(3,"4.2.2 Распределение по мастер-классам")
    r.paragraphs("""
    Расчёт строит граф с истоком, участниками, мастер-классами и стоком. Дуга от истока к участнику пропускает одну единицу потока. Дуга от участника к мастер-классу добавляется при наличии сохранённого предпочтения и совпадении форматов, а её стоимость равна приоритету. Дуга от очного мастер-класса к стоку ограничена числом мест. Пропускная способность онлайн-занятия равна числу участников, чего достаточно для задачи.

    Сервис последовательно ищет путь наименьшей стоимости по остаточной сети. Обратные дуги позволяют перевести ранее назначенного участника на другое доступное занятие, если так удаётся распределить дополнительного участника или получить меньшую суммарную стоимость. После исчерпания путей рассчитан максимальный поток минимальной стоимости.

    Сервис выполняет расчёт в транзакции, синхронизирует доступ к входным таблицам и заменяет весь сохранённый набор назначений. При ошибке изменения откатываются. Для каждой строки сохраняются участник, мастер-класс, использованный приоритет и время расчёта. После изменения исходных данных пересчёт запускает уполномоченный сотрудник.
    """)
    r.heading(2,"4.3 Процедуры, функции и модули",True)
    r.table("Основные программные операции",["Операция","Назначение"],[
        ("Login, Register, ChangePassword","Вход, регистрация с минимальными правами и изменение пароля"),
        ("Meta, Read, Write","Метаданные формы, выборка, проверка прав и изменение карточек"),
        ("RunReport, RunSQL, ReadOnly","Шаблоны и одиночные запросы в транзакции чтения"),
        ("Analytics, ExportChart","Агрегирование показателей и сохранение PNG/PDF"),
        ("Assign, match, augment","Расчёт и запись распределения, поиск увеличивающего пути"),
        ("AttachConsent, Consent","Проверка формата, хранение и извлечение файла"),
        ("count_first_priority, count_preferences","Число первых приоритетов и число всех предпочтений"),
        ("session_role, register_account","Метка роли активного пользователя и создание учётной записи"),
        ("ModuleInvoke, ModuleFree","Вызов библиотеки через C ABI и освобождение результата"),
    ],[6.3,10.2],f"Назначение основных процедур и методов приведено в таблице {r.tables+1}. Выдержки реализации приведены в приложении Б.")
    r.p("Модуль tables проверяет поля основных таблиц, references — поля справочников, documents предоставляет шаблоны, analytics — описания графиков, utilities — проверку нового пароля. Представления v_master_class_statistics и v_dictation_results формируют агрегированное расписание предпочтений и выдачу по диктанту.")


def testing(r):
    r.heading(1,"5 Тестирование программного продукта")
    r.heading(2,"5.1 Стратегия и испытательная среда")
    r.paragraphs("""
<<<<<<< HEAD
    Использованы модульные, интеграционные и сценарные проверки. Модульные проверки охватывают загрузку динамических библиотек, валидацию, защиту экспортируемых ячеек CSV и поиск назначения в ситуации, когда жадный выбор не даёт максимального числа участников. Для интеграционных проверок используется PostgreSQL 17 с отдельной учебной базой. Начальные данные ЛР4 состоят из 11 участников, 11 мастер-классов и 29 предпочтений [2].
=======
    Для испытаний использована версия CareerEvent из ветки codex/coursework-final [15]. Использованы модульные, интеграционные и сценарные проверки. Модульные проверки охватывают загрузку динамических библиотек, валидацию, защиту экспортируемых ячеек CSV, чтение сгенерированного XLSX и поиск назначения в ситуации, когда жадный выбор не даёт максимального числа участников. Для интеграционных проверок используется PostgreSQL 17 с отдельной учебной базой. Учебный набор для испытаний содержит 11 участников, 11 мастер-классов и 29 предпочтений.
>>>>>>> 2056515 (Present the coursework report as a standalone project)

    Сценарии интерфейса выполнены в Chromium через тестовый мост, передававший запросы тому же сервису Go и той же базе. Проверялись состояние форм, сообщения, доступность кнопок и содержимое результатов. Байтами в тестовой среде подтверждены форматы CSV и PNG. Системные диалоги Windows и запуск на Windows в протокол испытаний не включены. Для Windows выполнена кросс-сборка PE x64 и проверены имена экспортов DLL.
    """)
    r.heading(2,"5.2 Сценарии и протокол испытаний")
    r.table("Протокол проверки учётных записей и прав",["№","Действие","Ожидаемый и фактический результат"],[
        ("1","Пустой пароль и неверный пароль","Пустое поле отмечено формой. Неверный пароль отклонён."),
        ("2","Вход семью учебными профилями","Получено меню каждого профиля. Доступные заготовки выполнены."),
        ("3","Волонтёр меняет участника или запускает расчёт","Обе операции отклонены. Интерфейс не показывает кнопку аналитики."),
        ("4","Координатор работает с карточкой преподавателя","Редактирование доступно, удаление недоступно. Функция подсчёта вызвана."),
        ("5","Регистрация, повтор логина и попытка доступа к участникам","Создан профиль каталога, дубликат отклонён, доступ к участникам запрещён."),
        ("6","Смена пароля с неверным и действующим паролем","Неверный старый пароль отклонён. После смены прежний пароль не действует."),
    ],[1,6.15,9.35],f"Результаты проверок входа и доступа приведены в таблице {r.tables+1}.")
    r.table("Протокол проверки данных и выходных форм",["№","Действие","Ожидаемый и фактический результат"],[
        ("7","Создать, найти, обновить и удалить город","Операции выполнены. Отклонены пустое название, неверный формат контактов и даты, NaN и повторное удаление."),
        ("8","Найти участников по подписи «Новосибирск»","Найдена одна запись на исходном наборе. Подстрока обработана как параметр."),
        ("9","Запустить шаблоны и ручной запрос","Шесть шаблонов отработали. Запрос без строк сохранил заголовки."),
        ("10","Ввести опечатку, два оператора или изменяющий WITH","Запрос отклонён на уровне приложения либо PostgreSQL."),
        ("11","Применить период 01.11–03.11.2026","В расписании три даты. Построено шесть графиков. Обратный период отклонён."),
        ("12","Сохранить результат и график","CSV начинается с UTF-8 BOM. Из PNG получена стандартная сигнатура формата."),
        ("13","Пересчитать назначения","Получено 11 назначений, 0 пропусков, сумма приоритетов равна 13."),
        ("14","Прикрепить скан и получить его из базы","PDF возвращён без изменения байтов. Обычный текст отклонён."),
    ],[1,6.15,9.35],f"Операции с данными и экспорт проверены по таблице {r.tables+1}.",new_page=True)
    r.table("Протокол проверки интерфейса и сборки",["№","Проверка","Результат"],[
        ("15","Открыть отдельный диалог справочников, создать и удалить запись","Подтверждение открыто отдельным диалогом. Строка исчезла после подтверждения."),
        ("16","Сменить тему и плотность строк","Применились сохранённые параметры интерфейса."),
        ("17","Кросс-сборка Windows и проверка DLL","Получены CareerEvent.exe и пять DLL для x86-64. В каждой DLL есть ModuleInvoke и ModuleFree."),
    ],[1,6.15,9.35],f"Проверки интерфейса и комплекта поставки приведены в таблице {r.tables+1}.")
    r.structural("ЗАКЛЮЧЕНИЕ")
    r.paragraphs("""
    Разработано настольное приложение CareerEvent для профориентационного мероприятия НГТУ. Спроектированы база данных варианта 31 и ролевая модель. Подготовлен учебный набор для проверки функций приложения. Настроены рабочие профили сотрудников, профиль наблюдателя, права администратора и самостоятельная регистрация с доступом к каталогу занятий.

    Реализованы справочники, связующие таблицы, поиск и сортировка, хранение сканов, документы с подготовленными шаблонами и SQL-редактором, шесть аналитических графиков, локальные настройки и смена пароля. Алгоритм распределения на учебном наборе сохранил назначения для всех 11 участников при сумме приоритетов 13.

    Результат проверен модульными и интеграционными тестами, а также браузерными сценариями с PostgreSQL. Собран комплект Windows x64. На момент подготовки отчёта запуск исполняемого файла на целевом компьютере Windows остаётся отдельной проверкой. Приложение ведёт результаты диктанта и типы сертификатов. Интеграция с системой зачисления, автоматическая выдача сертификатов и рассылка приглашений в рамках работы не реализованы.

<<<<<<< HEAD
    Отчёт оформлен с учётом ГОСТ 7.32–2017 [10]. Библиографические описания приведены по ГОСТ Р 7.0.100–2018 [11]. Руководство пользователя и листинги включены в приложения А и Б.
=======
    Отчёт оформлен с учётом ГОСТ 7.32–2017 [16]. Библиографические описания приведены по ГОСТ Р 7.0.100–2018 [17]. Руководство пользователя и листинги включены в приложения А и Б.
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    """)
    r.structural("СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ")
    for i, source in enumerate(SOURCES, 1):
        r.p(f"{i}. {source}")


def appendices(r):
    r.structural("ПРИЛОЖЕНИЕ А")
    title = r.doc.add_paragraph("Руководство пользователя", "Heading 2")
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.first_line_indent = Cm(0)
    r.heading(3,"А.1 Подготовка и запуск")
    r.paragraphs("""
    На Windows распакуйте комплект в папку, доступную для записи. Для работы интерфейса требуется Microsoft Edge WebView2 Runtime. Если преподаватель использует Docker Desktop, запустите его и откройте Launch-CareerEvent.cmd. В автономном архиве папка pgsql уже содержит PostgreSQL 17. При самостоятельной сборке эту папку можно перенести из официального архива PostgreSQL 17 Windows x64 Binaries. Затем откройте тот же файл запуска. Скрипт подготовит локальную базу, выведет логин manager_user и пароль учебных ролей, после чего запустит программу.

    На Arch Linux параметры базы и демонстрационные пароли задаются в .env. После установки перечисленных в README зависимостей выполните make start. Для кросс-сборки используются make deps и make windows. Собранные файлы находятся в build/windows-x64. В обоих случаях меню и данные базы загружаются после входа.
    """)
    r.heading(3,"А.2 Вход и регистрация")
    r.list([
        "Введите логин и пароль и нажмите «Войти».",
        "Для создания новой учётной записи нажмите «Зарегистрироваться». Введите логин с латинской буквы и пароль длиной 10–128 символов с буквой и цифрой.",
        "После уведомления о создании записи войдите с выбранным паролем. Доступен каталог мастер-классов.",
    ],numbered=True)
    r.figure("manual/01_login.png","Компактное окно входа","показана форма входа.",True,8)
    r.figure("manual/09_registration.png","Форма регистрации","показано окно создания новой учётной записи.",True,8)
    r.heading(3,"А.3 Таблицы, справочники и карточки",True)
<<<<<<< HEAD
    r.p("Откройте нужную таблицу из меню слева или с главной страницы. Для просмотра данных другой роли выйдите из профиля и войдите под её логином.")
    r.figure("manual/02_tables.png","Главное окно и список таблиц","показано меню руководителя.",True)
    r.p("Чтобы открыть справочник, выберите пункт «Справочники», а затем название слева в диалоге. В строке поиска можно указывать части слов или числовых значений. Поиск по городу участников учитывает его название. Щелчок по заголовку столбца меняет направление сортировки.")
=======
    r.p("В верхней строке нажмите «Таблицы» и выберите название в выпадающем списке. Таблицы также можно открыть с главной страницы. Для просмотра данных другой роли выйдите из профиля и войдите под её логином.")
    r.figure("manual/02_tables.png","Верхняя навигация и выпадающий список таблиц","показан раскрытый список таблиц руководителя перед переходом.",True)
    r.p("Выберите нужный справочник в верхнем меню «Справочники». Он откроется в отдельном окне. Переключать справочники можно также в списке слева внутри этого окна. В строке поиска можно указывать части слов или числовых значений. Поиск по городу участников учитывает его название. Щелчок по заголовку столбца меняет направление сортировки.")
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    r.figure("manual/03_references.png","Диалог справочников","показан справочник городов в отдельном окне интерфейса.",True)
    r.figure("manual/11_search.png","Поиск участника по названию города","показан результат поиска по подписи внешнего ключа.",True)
    r.p("Для добавления нажмите «Добавить запись». Поля со звёздочкой обязательны. Выберите город и учебное заведение, укажите контакты, формат и ссылку на согласие. Запись сохраняется кнопкой «Добавить». Чтобы исправить существующую запись, нажмите «Изменить», внесите правки и выберите «Сохранить». В сохранённой карточке кнопки «Прикрепить скан» и «Сохранить скан» открывают выбор файла.")
    r.figure("manual/04_form.png","Форма нового участника","показаны обязательные поля и начальные значения.",True)
    r.p("Для удаления откройте запись и нажмите «Удалить». Проверьте действие в отдельном подтверждении. Если запись используется в других таблицах без каскадного удаления, PostgreSQL запретит операцию.")
    r.figure("manual/10_delete.png","Подтверждение удаления","показан диалог подтверждения для записи справочника.",True)
    r.heading(3,"А.4 Документы и аналитика",True)
    r.p("Откройте «Документы». Выберите шаблон «Расписание мастер-классов» и нажмите «Выполнить». Таблица результата появится под редактором. Для ручного запроса выберите «Свой запрос», например SELECT name, event_date FROM master_class ORDER BY event_date, и нажмите «Выполнить». Кнопка «Экспорт CSV» сохраняет текущую таблицу. При импорте CSV в Excel при необходимости укажите UTF-8 и разделитель «точка с запятой».")
    r.figure("manual/05_documents.png","Расписание на экране документов","показаны выбранный шаблон, SQL и результат.",True)
    r.p("Откройте «Аналитика». Задайте начальную и конечную даты, нажмите «Применить». Для исходных данных удобно выбрать период с 01.11.2026 по 03.11.2026. Прокрутите панель и нажмите PNG у нужного графика. «Обновить» перечитывает данные, «Сбросить» возвращает весь диапазон дат.")
    r.figure("manual/06_analytics.png","Аналитическая панель с фильтром","показаны границы периода и построенные диаграммы.",True)
    r.heading(3,"А.5 Настройки, пароль и распределение",True)
    r.p("В меню «Разное» откройте «Настройки», задайте размер текста, тему и плотность таблиц, нажмите «Применить». Для смены пароля выберите соответствующий пункт, введите старый пароль и дважды новый, затем нажмите «Изменить пароль». Для смены пользователя выберите «Выход».")
    r.figure("manual/07_settings.png","Настройки интерфейса","показаны три сохраняемых параметра.",True)
    r.figure("manual/12_password.png","Форма смены пароля","показаны поля действующего и нового паролей.",True)
<<<<<<< HEAD
    r.p("Руководитель открывает «Распределение участников», нажимает «Пересчитать назначения» и подтверждает пересчёт. После завершения видны число назначений, число участников без назначения и сумма приоритетов. Выгрузку результата можно открыть шаблоном «Назначения на мастер-классы».")
    r.figure("manual/08_assignment.png","Результат распределения","показаны назначения и показатели расчёта на данных ЛР4.",True)
=======
    r.p("Руководитель выбирает «Распределение участников» в верхнем меню «Таблицы», нажимает «Пересчитать назначения» и подтверждает пересчёт. После завершения видны число назначений, число участников без назначения и сумма приоритетов. Выгрузку результата можно открыть шаблоном «Назначения на мастер-классы».")
    r.figure("manual/08_assignment.png","Результат распределения","показаны назначения и показатели расчёта на учебном наборе.",True)
>>>>>>> 2056515 (Present the coursework report as a standalone project)
    r.figure("manual/13_volunteer.png","Рабочее пространство волонтёра","показан набор разделов с правами просмотра.",True)
    r.heading(3,"А.6 Типовые ошибки",True)
    r.list([
        "При ошибке входа проверьте раскладку, логин, пароль и запуск PostgreSQL. Пароль демонстрационной установки указан в локальном файле .env.",
        "Если приложение сообщает об отсутствии библиотеки, проверьте наличие папки plugins рядом с Windows-приложением. На Linux выполните make plugins.",
        "Если запись не сохраняется, проверьте поля со звёздочкой, диапазоны значений и существование выбранных справочников. Дубликаты телефонов и электронных адресов отклоняются.",
        "При отказе удалить справочную запись проверьте, какие карточки ссылаются на неё. Переназначьте ссылки, если это требуется по задаче.",
        "Проверьте права и синтаксис при ошибке SQL. Для широкого запроса используйте условия WHERE и LIMIT. При пустом результате проверьте даты и параметры.",
        "Если новая учётная запись не видит личных данных и аналитики, требуемый профиль должен выдать администратор базы.",
    ])
    r.structural("ПРИЛОЖЕНИЕ Б")
    p = r.doc.add_paragraph("Листинг основных элементов программы", "Heading 2")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    r.p("Приведены фрагменты кода окончательной сборки. Номера слева соответствуют строкам исходных файлов.")
    for label, filename, start, stop in [
        ("Б.1 Регистрация учётной записи","sql/bootstrap_app.sql","CREATE OR REPLACE FUNCTION app_meta.register_account","GRANT EXECUTE ON FUNCTION app_meta.register_account"),
        ("Б.2 SQL в транзакции чтения","internal/db/postgres.go","func (c *Conn) ReadOnly",""),
        ("Б.3 Построение назначения","internal/service/assignment.go","func match(","func (s *Service) Assign"),
        ("Б.4 Защищённое изменение записи","internal/service/service.go","func (s *Service) Write(","func (s *Service) reportSQL"),
    ]:
        r.heading(3,label,True)
        lines=(ROOT/filename).read_text().splitlines()
        first=next(i for i,line in enumerate(lines,1) if line.startswith(start))
        last=next((i-1 for i,line in enumerate(lines,1) if stop and line.startswith(stop)),len(lines))
        if label.startswith("Б.4"):
            last=first+32
        r.listing(filename,first,last)


def build(out, pages):
    r=Report()
    summary=set_up_report(r,pages)
    analysis(r)
    design(r)
    implementation(r)
    testing(r)
    appendices(r)
    summary.runs[0].text = f"Отчёт {pages} с., {r.figures+r.appendix_figures} рис., {r.tables} табл., {len(SOURCES)} источн., 2 прил."
    out.parent.mkdir(parents=True, exist_ok=True)
    r.doc.save(out)
    print(f"{out} · {r.figures} main figures · {r.appendix_figures} appendix figures · {r.tables} tables")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output",type=Path)
    parser.add_argument("--pages",type=int,default=50)
    args=parser.parse_args()
    build(args.output,args.pages)
