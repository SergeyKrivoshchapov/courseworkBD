"""Build the editable ГОСТ 7.32-2017 course report from SQL and source assets."""
from __future__ import annotations

import argparse
import hashlib
import json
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
    "Kosasih W, P. Performance Comparison of Tauri and Electron Frameworks in Multiplatform Desktop Application Development / P. Kosasih W, M. Engel // bit-Tech. — 2026. — Vol. 8, no. 3. — P. 3875–3882. — DOI 10.32877/bt.v8i3.3733.",
    "Web Application Packaging – Deploying Web Applications as Traditional Desktop Applications in CERN’s Control Centre / M. H. von Hohenbühel, S. Deghaye, E. Galatas [et al.] // Proceedings of ICALEPCS 2023. — Geneva : JACoW Publishing, 2023. — P. 746–751. — DOI 10.18429/JACoW-ICALEPCS2023-TUPDP090.",
    "Electron Documentation. Process Model / OpenJS Foundation. — URL: https://www.electronjs.org/docs/latest/tutorial/process-model (дата обращения: 29.11.2026). — Текст : электронный.",
    "Tauri Documentation. Architecture / Tauri Programme. — URL: https://v2.tauri.app/concept/architecture/ (дата обращения: 29.11.2026). — Текст : электронный.",
    "Weber, S. J. PyMoDAQ: An open-source Python-based software for modular data acquisition / S. J. Weber // Review of Scientific Instruments. — 2021. — Vol. 92, no. 4. — Art. 045104. — DOI 10.1063/5.0032116.",
    "Qt for Python. PySide6 / The Qt Company. — URL: https://doc.qt.io/qtforpython-6/ (дата обращения: 29.11.2026). — Текст : электронный.",
    "Visual Studio Code Documentation. Go and Visual Studio Code / Microsoft. — URL: https://code.visualstudio.com/docs/languages/go (дата обращения: 29.11.2026). — Текст : электронный.",
    "Krivoshchapov, S. «Профориентационное мероприятие» : программный проект. Ветка codex/coursework-final / S. Krivoshchapov. — URL: https://github.com/SergeyKrivoshchapov/courseworkBD/tree/codex/coursework-final (дата обращения: 29.11.2026). — Текст : электронный.",
    "ГОСТ 7.32–2017. Система стандартов по информации, библиотечному и издательскому делу. Отчёт о научно-исследовательской работе. Структура и правила оформления : межгосударственный стандарт. — Москва : Стандартинформ, 2017. — Текст : непосредственный.",
    "ГОСТ Р 7.0.100–2018. Система стандартов по информации, библиотечному и издательскому делу. Библиографическая запись. Библиографическое описание. Общие требования и правила составления : национальный стандарт Российской Федерации. — Москва : Стандартинформ, 2018. — Текст : непосредственный.",
]


def node(tag, **values):
    item = OxmlElement("w:" + tag)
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
    for key in list(families.attrib):
        if key.lower().endswith("theme"):
            del families.attrib[key]
    for family in ("ascii", "hAnsi", "eastAsia", "cs"):
        families.set(qn("w:" + family), FONT)
    properties.append(node("lang", val="ru-RU"))


class Report:
    def __init__(self, toc_entries=None):
        self.toc_entries = toc_entries
        self.doc = Document()
        self.figures = self.tables = self.appendix_figures = self.formulas = 0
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
            st.paragraph_format.space_before = Pt(0)
            st.paragraph_format.space_after = Pt(0)
            st.paragraph_format.first_line_indent = Cm(1.25)
            st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            st.paragraph_format.keep_with_next = True
            st.paragraph_format.page_break_before = level == 1
            st.paragraph_format.line_spacing = 1.5
        body = self.paragraph_style("Основной текст отчёта")
        self.paragraph_style("Элемент списка", body.name)
        self.paragraph_style("Сокращение и обозначение", body.name)
        self.paragraph_style("Библиографическая запись", body.name)
        for level in (2, 3):
            st = self.paragraph_style(f"Заголовок {level} с новой страницы", f"Heading {level}",
                                      page_break_before=True)
            st._element.get_or_add_pPr().append(node("outlineLvl", val=level - 1))
        self.paragraph_style("Заголовок структурного элемента", "Heading 1",
                             alignment=WD_ALIGN_PARAGRAPH.CENTER, first_line_indent=Cm(0))
        st = styles["Заголовок структурного элемента"]
        st._element.get_or_add_pPr().append(node("outlineLvl", val=0))
        st = self.paragraph_style("Заголовок вне содержания", alignment=WD_ALIGN_PARAGRAPH.CENTER,
                                  first_line_indent=Cm(0), page_break_before=True)
        st.font.bold = True
        st = self.paragraph_style("Название приложения", "Heading 2",
                                  alignment=WD_ALIGN_PARAGRAPH.CENTER, first_line_indent=Cm(0))
        st._element.get_or_add_pPr().append(node("outlineLvl", val=1))

        cover = self.paragraph_style("Титульный лист", alignment=WD_ALIGN_PARAGRAPH.CENTER,
                                     first_line_indent=Cm(0))
        for name, space, bold in (
            ("Кафедра", 10, False), ("Вид работы", 65, True), ("Тема работы", 12, True),
            ("Дисциплина", 8, False), ("Город и год", 39, False),
        ):
            st = self.paragraph_style(f"Титульный лист — {name}", cover.name, space_before=Pt(space))
            if bold:
                st.font.bold = True
        self.paragraph_style("Отступ перед подписями", first_line_indent=Cm(0), space_before=Pt(30))
        self.paragraph_style("Реквизиты титульного листа", first_line_indent=Cm(0),
                             alignment=WD_ALIGN_PARAGRAPH.LEFT, line_spacing=1.3)

        self.paragraph_style("Ссылка на рисунок или таблицу", body.name, keep_with_next=True)
        self.paragraph_style("Ссылка на таблицу с новой страницы", "Ссылка на рисунок или таблицу",
                             page_break_before=True)
        self.paragraph_style("Рисунок", alignment=WD_ALIGN_PARAGRAPH.CENTER,
                             first_line_indent=Cm(0), keep_with_next=True)
        self.paragraph_style("Подпись рисунка", alignment=WD_ALIGN_PARAGRAPH.CENTER,
                             first_line_indent=Cm(0))
        self.paragraph_style("Подпись таблицы", alignment=WD_ALIGN_PARAGRAPH.LEFT,
                             first_line_indent=Cm(0), keep_with_next=True)
        code = self.paragraph_style("Листинг кода", alignment=WD_ALIGN_PARAGRAPH.LEFT,
                                    first_line_indent=Cm(0), line_spacing=1)
        code.font.size = Pt(12)
        self.paragraph_style("Подпись листинга", body.name)
        cell = self.paragraph_style("Текст таблицы", alignment=WD_ALIGN_PARAGRAPH.LEFT,
                                    first_line_indent=Cm(0), line_spacing=1, keep_with_next=True)
        cell.font.size = Pt(12)
        self.paragraph_style("Последняя строка таблицы", cell.name, keep_with_next=False)
        self.paragraph_style("Заголовок столбца", cell.name).font.bold = True
        formula = self.paragraph_style("Формула", alignment=WD_ALIGN_PARAGRAPH.LEFT,
                                       first_line_indent=Cm(0), space_before=Pt(14),
                                       space_after=Pt(14), keep_with_next=True)
        formula.paragraph_format.tab_stops.add_tab_stop(Cm(8.25), WD_TAB_ALIGNMENT.CENTER)
        formula.paragraph_format.tab_stops.add_tab_stop(Cm(16.5), WD_TAB_ALIGNMENT.RIGHT)
        for name, base in (("Таблица отчёта", "Table Grid"), ("Реквизиты на титуле", "Normal Table")):
            styles.add_style(name, WD_STYLE_TYPE.TABLE).base_style = styles[base]
        for level in range(1, 4):
            st = styles.add_style(f"TOC {level}", WD_STYLE_TYPE.PARAGRAPH)
            st.base_style = standard
            font(st)
            st.paragraph_format.first_line_indent = Cm(0)
            st.paragraph_format.left_indent = Cm((level - 1) * .50)
            st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            st.paragraph_format.tab_stops.add_tab_stop(Cm(16.5), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
        page = self.paragraph_style("Номер страницы", first_line_indent=Cm(0),
                                    right_indent=Cm(1.5), alignment=WD_ALIGN_PARAGRAPH.CENTER)
        footer = sec.footer.paragraphs[0]
        footer.style = page
        footer._p.append(node("fldSimple", instr="PAGE"))
        sec.first_page_footer.paragraphs[0].style = page
        self.doc.settings.element.append(node("updateFields", val="true"))
        self.doc.core_properties.title = TITLE
        self.doc.core_properties.author = "Кривощапов Сергей Владиславович"
        self.doc.core_properties.subject = "Курсовая работа по дисциплине «Базы данных». Вариант 31."

    def paragraph_style(self, name, base="Normal", **properties):
        styles = self.doc.styles
        style = styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        style.base_style = styles[base]
        for key, value in properties.items():
            setattr(style.paragraph_format, key, value)
        return style

    def cover(self, kind="КУРСОВОЙ РАБОТЕ", title=TITLE):
        for text, style in (
            ("МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РФ", ""),
            ("ФЕДЕРАЛЬНОЕ ГОСУДАРСТВЕННОЕ БЮДЖЕТНОЕ\nОБРАЗОВАТЕЛЬНОЕ УЧРЕЖДЕНИЕ ВЫСШЕГО ОБРАЗОВАНИЯ", ""),
            ("«НОВОСИБИРСКИЙ ГОСУДАРСТВЕННЫЙ\nТЕХНИЧЕСКИЙ УНИВЕРСИТЕТ»", ""),
            ("Кафедра автоматизированных систем управления", "Кафедра"),
            (f"ОТЧЁТ\nпо {kind}", "Вид работы"),
            (title, "Тема работы"),
            ("по дисциплине «Базы данных»", "Дисциплина"),
            ("Вариант 31", ""),
        ):
            self.p(text, f"Титульный лист — {style}" if style else "Титульный лист")
        self.p("", "Отступ перед подписями")
        tab = self.doc.add_table(rows=1, cols=2, style="Реквизиты на титуле")
        tab.autofit = False
        for i, (w, text) in enumerate([
            (8.7, "Выполнил\nСтудент гр. АВТ-414, АВТФ\nКривощапов Сергей Владиславович\n\n«___» ____________ 2026 г.\n_______________________\nПодпись"),
            (7.8, "Проверил\nАссистент каф. АСУ\nАнтонянц Егор Николаевич\n\n«___» ____________ 2026 г.\n_______________________\nПодпись"),
        ]):
            tab.columns[i].width = Cm(w)
            cell = tab.cell(0, i)
            cell.width = Cm(w)
            cell.text = text
            cell.paragraphs[0].style = "Реквизиты титульного листа"
        self.p("Новосибирск 2026", "Титульный лист — Город и год")

    def p(self, text, style="Основной текст отчёта"):
        return self.doc.add_paragraph(text, style)

    def paragraphs(self, text):
        for paragraph in text.strip().split("\n\n"):
            self.p(paragraph.replace("\n", " "))

    def structural(self, title, include=True):
        style = "Заголовок структурного элемента" if include else "Заголовок вне содержания"
        return self.p(title, style)

    def heading(self, level, title, new_page=False):
        style = f"Заголовок {level} с новой страницы" if new_page and level > 1 else f"Heading {level}"
        return self.p(title, style)

    def toc(self):
        instruction = node("instrText")
        instruction.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        instruction.text = ' TOC \\o "1-3" \\h \\z \\u '
        if self.toc_entries:
            for index, (level, label, page) in enumerate(self.toc_entries):
                paragraph = self.doc.add_paragraph(style=f"TOC {min(level, 3)}")
                if index == 0:
                    field = paragraph.add_run()._r
                    field.append(node("fldChar", fldCharType="begin"))
                    field.append(instruction)
                    field.append(node("fldChar", fldCharType="separate"))
                link = node("hyperlink", anchor=self.bookmark_name(label))
                run = node("r")
                value = node("t")
                value.text = label
                run.append(value)
                link.append(run)
                paragraph._p.append(link)
                paragraph.add_run(f"\t{page}")
                if index == len(self.toc_entries) - 1:
                    paragraph.add_run()._r.append(node("fldChar", fldCharType="end"))
            return
        p = self.doc.add_paragraph(style="TOC 1")
        r = p.add_run()
        r._r.append(node("fldChar", fldCharType="begin"))
        r._r.append(instruction)
        r._r.append(node("fldChar", fldCharType="separate"))
        placeholder = node("t")
        placeholder.text = "Обновите оглавление"
        r._r.append(placeholder)
        r._r.append(node("fldChar", fldCharType="end"))

    @staticmethod
    def bookmark_name(label):
        return "Section" + hashlib.sha256(label.encode()).hexdigest()[:20]

    def save(self, output):
        for index, paragraph in enumerate(self.doc.paragraphs):
            if paragraph.style._element.xpath("./w:pPr/w:outlineLvl"):
                bookmark = node("bookmarkStart", id=index, name=self.bookmark_name(paragraph.text))
                paragraph._p.insert(1, bookmark)
                paragraph._p.append(node("bookmarkEnd", id=index))
        self.doc.save(output)

    def list(self, items, numbered=False):
        for i, text in enumerate(items, 1):
            self.p(f"{i}) {text}" if numbered else f"– {text}", "Элемент списка")

    def figure(self, path, caption, relation, appendix=False, width=16.5, max_height=15.8):
        if appendix:
            self.appendix_figures += 1
            number = f"А.{self.appendix_figures}"
        else:
            self.figures += 1
            number = str(self.figures)
        self.p(f"На рисунке {number} {relation}", "Ссылка на рисунок или таблицу")
        path = ASSETS / path
        with Image.open(path) as im:
            width = min(width, max_height * im.width / im.height)
        self.p("", "Рисунок").add_run().add_picture(str(path), width=Cm(width))
        self.p(f"Рисунок {number} – {caption}", "Подпись рисунка")

    def table(self, title, headers, rows, widths, reference=None, new_page=False):
        self.tables += 1
        style = "Ссылка на таблицу с новой страницы" if new_page else "Ссылка на рисунок или таблицу"
        self.p(reference or f"В таблице {self.tables} приведено описание.", style)
        self.p(f"Таблица {self.tables} – {title}", "Подпись таблицы")
        table = self.doc.add_table(rows=0, cols=len(headers), style="Таблица отчёта")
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
                if i == 0:
                    p.style = "Заголовок столбца"
                elif i == len(full) - 1:
                    p.style = "Последняя строка таблицы"
                else:
                    p.style = "Текст таблицы"
                p.add_run(str(text))

    def formula(self, expression):
        self.formulas += 1
        self.p(f"\t{expression}\t({self.formulas})", "Формула")

    def listing(self, filename, start, end):
        lines = (ROOT / filename).read_text().splitlines()
        self.p(f"Файл {filename}.", "Подпись листинга")
        for text in lines[start - 1:end]:
            self.p(text.expandtabs(4), "Листинг кода")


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
    "role_code": "Код прикладной роли",
}


def read_dictionary():
    paths = (
        ROOT / "sql/schema.sql",
        ROOT / "sql/functions.sql",
        ROOT / "sql/bootstrap_app.sql",
    )
    for path in paths:
        text = path.read_text()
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
                    r"(\w+)\s+(serial|integer|double precision|timestamptz|varchar(?:\(\d+\))?|[a-z_]+_value|boolean|text|bytea|date)(?=\s|$)", column, re.I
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
                if kind.lower() == "serial":
                    info.append("Автоматический номер")
                if "UNIQUE" in column:
                    info.append("Уникальное значение")
                if "ON DELETE CASCADE" in column:
                    info.append("Каскадное удаление")
                if field in CHECKS:
                    info.append(CHECKS[field])
                elif "DEFAULT false" in column:
                    info.append("По умолчанию false")
                if kind.endswith("_value"):
                    info.append(kind)
                label = FIELD_NAMES.get(field)
                rows.append((keys, field, ("ENUM" if kind.endswith("_value") else kind.upper()), "Да" if required else "Нет", ". ".join(([label] if label else []) + info) or "—"))
            yield name, rows


def set_up_report(r, pages):
    r.cover()
    r.structural("РЕФЕРАТ", include=False)
    summary = r.p(f"Отчёт {pages} с., 20 рис., 32 табл., {len(SOURCES)} источн., 2 прил.")
    r.p("ПРОФОРИЕНТАЦИЯ, БАЗА ДАННЫХ, МАСТЕР-КЛАСС, РОЛЕВОЙ ДОСТУП, POSTGRESQL, РАСПРЕДЕЛЕНИЕ УЧАСТНИКОВ, АНАЛИТИКА")
    r.paragraphs("""
    Объект исследования — организация профориентационного мероприятия университета. Предмет исследования — модель хранения данных о его участниках, мастер-классах, предпочтениях, результатах цифрового диктанта и правах сотрудников.

    Цель работы — освоить принципы проектирования базы данных, интеграции приложения с системой управления базами данных и разработки графического интерфейса. В ходе работы сформирована схема варианта 31, разработаны экранные формы и ролевая модель, реализованы документы, распределение участников и аналитика.

    Применены методы анализа требований, моделирования сущностей и связей, нормализации отношений, разработки реляционных запросов и функционального тестирования. Получено настольное приложение «Профориентационное мероприятие» с клиентом Go/Wails, базой PostgreSQL и динамическими модулями. Реализованы фильтры по столбцам, многоуровневая сортировка, экспорт CSV и аналитическая панель с шестью графиками. На учебном наборе распределены все 11 участников при сумме приоритетов 13. Приложение предназначено для сопровождения университетских профориентационных мероприятий.
    """)
    r.structural("СОДЕРЖАНИЕ", include=False)
    r.toc()
    r.structural("ПЕРЕЧЕНЬ СОКРАЩЕНИЙ И ОБОЗНАЧЕНИЙ")
    for term in (
        "БД — база данных",
        "СУБД — система управления базами данных",
        "CRUD (Create, Read, Update, Delete) — создание, чтение, изменение и удаление записей",
        "DFD (Data Flow Diagram) — диаграмма потоков данных",
        "UML (Unified Modeling Language) — унифицированный язык моделирования",
        "PK (Primary Key) — первичный ключ",
        "FK (Foreign Key) — внешний ключ",
        "SQL (Structured Query Language) — язык структурированных запросов",
        "CSV (Comma-Separated Values) — текстовый формат табличных данных с разделителем",
        "PNG (Portable Network Graphics) — формат растрового изображения",
        "PDF (Portable Document Format) — формат электронного документа",
        "DLL (Dynamic-Link Library) — динамически подключаемая библиотека Windows",
    ):
        r.p(term, "Сокращение и обозначение")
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

    Справочники аудиторий и учебных групп позволяют исправлять название сразу во всех связанных карточках. Читаемые подписи помогают выбирать и искать записи. Правила внешних ключей определяют, какие ссылки блокируют удаление и какие строки связи удаляются каскадно.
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

    Для сотрудников требуется получать реестр участников, расписание занятий, список преподавателей по мастер-классам, предпочтения, ведомость диктанта и назначения. Формы экспортируются в CSV и открываются в табличном редакторе. Подготовка показателей по запросу обращается к актуальным данным и уменьшает расхождения между рабочим списком и выгрузкой.

    Руководитель использует аналитическую панель при планировании: сравнивает число участников по городам, очный и онлайн-форматы, распределение баллов диктанта, загрузку расписания и интерес к занятиям. Даты в варианте относятся к мастер-классам. Поэтому период применяется к расписанию, популярности и приоритетам мастер-классов. Показатели форматов участия, городов и баллов строятся по всей базе.

    Приложение предназначено для сотрудников мероприятия. Рабочие учётные записи подготавливает администратор базы данных. Карточка школьника и логин оператора образуют разные сущности. Привилегированные профили назначаются при настройке базы. Выдача сертификатов внешней системой НГТУ и отправка приглашений по электронной почте остаются за пределами учебного фрагмента.
    """)
    r.heading(2,"1.2 Шаблоны входных и выходных данных",True)
    r.table("Входные и выходные данные системы",["Сценарий","Входные данные","Выходные данные"],[
        ("Учётная запись","Логин и пароль. Действующий и новый пароли при замене","Результат входа, пункты меню роли"),
        ("Карточка участника","Контакты, класс, город, школа, формат, согласие","Строка участника, скан, сообщение об ошибке"),
        ("Мастер-классы","Название, формат, дата, вместимость, связи, приоритеты","Расписание, таблицы связей, назначения"),
        ("Диктант","Балл, приз, тип сертификата","Ведомость с результатами"),
        ("Документы","Шаблон или одиночный SQL-запрос","Таблица результата, CSV"),
        ("Аналитика","Дата начала и дата окончания периода","Шесть графиков, PNG или PDF"),
    ],[3.2,6.6,6.7],"В таблице 1 приведены источники и результаты основных операций.")
    r.p("Входная форма участника содержит ФИО, город, учебное заведение, класс, электронный адрес, телефон, формат участия и ссылку на согласие. Город и учреждение выбираются из справочников. При наличии файла согласия к сохранённой карточке прикрепляется скан. Для фильтра таблицы входным набором служат столбец, оператор и значение. До применения может быть задано несколько условий.")
    r.p("В выходной форме «Расписание мастер-классов» выводятся идентификатор, название занятия, дата, формат, вместимость и аудитории. Например, занятие «Веб-программирование» имеет очный формат, проводится 01.11.2026 в аудитории 101 и рассчитано на 30 мест. При экспорте результата SQL набор столбцов соответствует запросу. CSV содержит строку заголовков и значения с разделителем «точка с запятой».")
    r.figure("report-diagrams/01-context.png","Контекстная диаграмма DFD","показаны информационные потоки между «Профориентационное мероприятие» и пользовательскими группами.")
    r.figure("report-diagrams/02-dfd.png","Диаграмма потоков данных первого уровня","показано взаимодействие прикладных процессов с хранилищами. Стрелки обозначают передачу данных.")
    r.heading(2,"1.3 Проектирование ролевой модели системы",True)
    r.paragraphs("""
    Ролевая модель включает пять функциональных ролей: руководитель, координатор, регистратор, волонтёр и преподаватель. Администратор приложения наследует прикладные права руководителя. Наблюдатель имеет доступ на чтение к рабочим данным, за исключением двоичного содержимого согласий. Права PostgreSQL [2] служат вторым уровнем контроля после прикладной проверки меню и операции.
    """)
    r.table("Права на основные таблицы",["Объект","Рук. / адм.","Коорд.","Рег.","Вол. / преп.","Набл."],[
        ("Участники","CRUD","—","CRUD","R","R"),("Мастер-классы","CRUD","CRUD","—","R","R"),
        ("Преподаватели","CRUD","CRU","—","R","R"),("Волонтёры","CRUD","CRUD","—","—","R"),
        ("Предпочтения","CRUD","—","—","—","R"),("Назначения","CRUD","—","—","—","R"),
        ("Сканы согласий","CRUD","—","CRUD","—","—")
    ],[5,2.7,2,1.65,3,2.15],"В таблице 2 приведены права на основные таблицы. C — добавление, R — чтение, U — изменение, D — удаление. Тире означает отсутствие прав.")
    r.table("Права на справочники и таблицы связей",["Объект","Рук. / адм.","Коорд.","Рег.","Вол. / преп.","Набл."],[
        ("Города","CRUD","—","R","R","R"),("Учебные заведения","CRUD","—","CRUD","R","R"),
        ("Аудитории","CRUD","R","—","R","R"),("Должности, подразделения, места работы","CRUD","R","—","—","R"),
        ("Группы, специальности, факультеты","CRUD","R","—","—","R"),("Учёные степени","CRUD","—","—","—","R"),
        ("Связь занятия с аудиторией","CRUD","R","—","R","R"),("Связь занятия с преподавателем","CRUD","R","—","—","R"),
        ("Связи преподавателя со степенью и занятия с волонтёром","CRUD","—","—","—","R"),
    ],[5,2.7,2,1.65,3,2.15],"В таблице 3 перечислены операции со справочниками и таблицами связей. Права совпадают с выданными привилегиями PostgreSQL.",new_page=True)
    r.p("Координатор может вызвать функцию count_first_priority. Удаление карточек преподавателей разрешено руководителю и администратору. Пункт «Аналитика» доступен руководителю, администратору и наблюдателю. Пересчёт назначений доступен руководителю и администратору.")


def design(r):
    r.heading(1,"2 Проектирование архитектуры системы")
    r.heading(2,"2.1 Моделирование структур данных")
    r.heading(3,"2.1.1 Концептуальная модель")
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
    r.heading(2,"2.2 Описание структуры таблиц",True)
    r.heading(3,"2.2.1 Таблицы предметной области")
    r.p("Словарь описывает 19 таблиц предметной области. PK обозначает первичный ключ, FK — внешний ключ. Тип SERIAL создаёт целочисленный ключ со значением из последовательности. В примечаниях к атрибуту ENUM указано имя типа. В связующих таблицах уникальная пара внешних ключей исключает создание повторной связи.")
    for name, rows in read_dictionary():
        if name == "participant_assignment":
            r.heading(3,"2.2.2 Дополнительные таблицы приложения",True)
            r.p("Таблицы назначений и согласий находятся в схеме public. В app_meta таблица app_user связывает пользователя PostgreSQL с прикладной ролью. Проверочные значения SCRAM-SHA-256 хранятся в системном каталоге pg_authid.")
        table_id = r.tables + 1
        r.table(f"Сущность «{DESCRIPTIONS[name]}» ({name})",
                ["Ключ","Наименование","Тип и размер","Обяз. поле","Примечания"],rows,
                [1.4,4.35,2.95,1.65,6.15],
                f"В таблице {table_id} приведены поля сущности «{DESCRIPTIONS[name]}».")
    r.heading(2,"2.3 Спецификация программного продукта",True)
    r.heading(3,"2.3.1 Функциональные требования")
    r.list([
        "Окно входа содержит поля логина и пароля. После входа открывается первая доступная таблица.",
        "Верхнее горизонтальное меню показывает доступные разделы. Пункт «Таблицы» раскрывает список таблиц текущей роли.",
        "Для доступных справочников и основных таблиц поддерживаются CRUD, общий поиск, совмещаемые фильтры по столбцам, сортировка по нескольким столбцам, подгрузка записей при прокрутке и экспорт в CSV.",
        "В документах доступны шесть SQL-шаблонов, ручной ввод одиночного SELECT, в том числе с читающим WITH, таблица результата и экспорт CSV.",
        "Аналитика показывает шесть графиков, поддерживает фильтр по датам, обновление и сохранение PNG или PDF.",
        "В справке есть руководство и сведения о программе. В меню «Разное» есть три настройки, смена пароля и выход.",
        "Алгоритм назначения учитывает приоритеты, формат участия и вместимость очных мастер-классов.",
    ])
    r.heading(3,"2.3.2 Нефункциональные требования")
    r.paragraphs("""
    Зависимые записи защищаются ограничениями PostgreSQL. SQL для поиска, фильтрации и редактирования параметризован. Светлая и тёмная темы обеспечивают различимость надписей в том числе в таблицах, формах, списках и графиках. Запрос отчёта выполняется в транзакции READ ONLY с ограничением времени выполнения в СУБД и выдачей до 5000 строк. Результат хеширования пароля хранится средствами SCRAM-SHA-256. Формы выдают сообщения валидации, а операции входа, записи и назначения отражаются в локальном журнале без паролей и текстов запросов.

    Предусмотрены Linux x86-64 с WebKitGTK 4.1 и Windows x64 с Microsoft Edge WebView2. Клиент и сервер PostgreSQL могут быть запущены на одном компьютере. Команды создания и обновления установки приведены в приложении А.
    """)
    r.heading(3,"2.3.3 Компоненты и связи")
    r.p("Данные предметной области и права ролей хранятся в PostgreSQL [2]. Wails связывает графический интерфейс и экземпляр DesktopApp [3]. Контроллер передаёт именованные операции сервису Go. Сервис управляет сеансом PostgreSQL, проверяет права и загружает динамические модули. Модули обмениваются данными с сервисом через JSON, передаваемый по C ABI. Выделенная модулем строка освобождается вызовом ModuleFree.")
    r.figure("report-diagrams/06-architecture.png","Архитектура «Профориентационное мероприятие»","представлены компоненты интерфейса, прикладной логики, PostgreSQL и файловых операций.")
    r.figure("report-diagrams/07-uml.png","UML-диаграмма прикладных типов","показаны отношения между контроллером, сервисом, соединением и библиотеками.")
    r.heading(3,"2.3.4 Проектирование аналитической панели",True)
    r.paragraphs("""
    Разделы приложения, таблицы и справочники выбираются в верхнем меню. Для светлого и тёмного режима заданы согласованные цвета текста, фона, границ и подписей графиков. При более узком окне карточки диаграмм выстраиваются в одну колонку.

    Макет предусматривает панель периода и ручного обновления, строку сводных показателей и сетку из шести графиков. У каждой диаграммы показан период, доступны кнопки PNG и PDF и раскрываемая таблица точных значений. Столбчатые и линейный графики имеют подписи осей и единиц измерения. При изменении ширины окна графики перерисовываются под размер карточки. Кольцевая диаграмма подходит для долей форматов и приоритетов. Столбчатые графики показывают сравнение городов, популярность занятий и интервалы баллов. Линейный график отображает число мастер-классов по датам.
    """)
    r.figure("report-diagrams/08-dashboard.png","Макет аналитической панели","представлено размещение фильтров, сводных показателей, диаграмм и команд экспорта.")


def implementation(r):
    r.heading(1,"3 Выбор программных средств разработки")
    r.paragraphs("""
    Для хранения данных выбран PostgreSQL 17 [2]. СУБД поддерживает внешние ключи, транзакции, представления, серверные роли и SCRAM-SHA-256. Для проверки применяется psql. Привилегии и исходные записи поставляются SQL-скриптами.

    Wails запускает встроенный веб-интерфейс средствами системного WebView и передаёт вызовы функциям Go [3]. Go компилирует исполняемый файл и библиотеки в режиме c-shared [4]. PostgreSQL-клиент pgx обеспечивает расширенный протокол и передачу параметров [5]. cgo сохраняется в динамических библиотеках. Для их кросс-сборки с Arch используется совместимый компилятор MinGW-w64.

    TypeScript применяется для обработки форм и типизации объектов [6]. Визуализации строятся средствами Canvas API [7]. Скомпилированный JavaScript, стили и иллюстрации справки встраиваются в бинарный файл. Для сборки исходников используются Node.js, npm и Make. В качестве среды редактирования подходит Visual Studio Code с расширениями Go и TypeScript. Compose используется для воспроизводимого запуска PostgreSQL [8]. Для CSV используется стандартный пакет encoding/csv. На Windows предусмотрен вариант с локальными бинарными файлами PostgreSQL.
    """)
    r.p("Для выбора стека настольного интерфейса сопоставлены способ отрисовки, язык приложения и интеграция с динамическими библиотеками. Публикации о настольной поставке веб-приложений [9, 10] описывают два подхода. Electron включает Chromium в пакет приложения. Tauri и Wails используют системный WebView [3, 10].")
    r.table("Сравнение средств разработки настольного интерфейса",["Средство","Язык и модель UI","Применимость к варианту 31"],[
        ("Electron [9, 11]", "JavaScript/TypeScript, Chromium и Node.js", "Единый движок на разных ОС. Пакет включает среду исполнения. Для интеграции модулей Go нужен дополнительный интерфейс."),
        ("Tauri [9, 12]", "Rust и системный WebView", "Интерфейс может использовать TypeScript. Для связи с прикладной логикой Go понадобилась бы интеграция из Rust."),
        ("Python и Qt [13, 14]", "Python и виджеты Qt", "Модульную интеграцию иллюстрирует приложение PyMoDAQ [13]. Для «Профориентационное мероприятие» понадобились бы поставка Python/Qt и связь с модулями Go."),
        ("Wails [3, 10]", "Go и TypeScript в системном WebView", "Веб-интерфейс вызывает Go, сервис работает с PostgreSQL через pgx и загружает SO/DLL через C ABI."),
    ],[3.1,4.4,9.0])
    r.p("Выбран Wails с Go и TypeScript. Wails связывает формы и графики с сервисом Go, в котором сосредоточены работа с PostgreSQL и загрузка модулей. Один набор веб-форм и графиков используется в Linux и Windows. Интеграция сохраняет прикладной код и C ABI на обеих платформах [3, 4].")
    r.p("Для редактирования и отладки выбран Visual Studio Code с расширением Go [15]. В редакторе доступны переход к объявлениям и запуск тестов, а сборка проверяется командами Make и npm.")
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
    При запуске открывается компактная форма из двух полей. Окно отдельно сообщает, что логин не найден, пароль неверен, соединение отсутствует или PostgreSQL отклонил подключение. При входе PostgreSQL проверяет учётные данные. Сервис считывает роль и возвращает доступное меню. После входа окно увеличивается. Главное меню размещается по центру верхней части окна на одной строке, независимо от ширины блоков с названием приложения и профилем. При нажатии на «Таблицы» список разрешённых таблиц раскрывается на текущем экране. Страница выбранной таблицы открывается после выбора её названия.

    В разделе «Справочники» объект выбирают из выпадающего списка верхнего меню. Выбранный справочник открывается в основной области окна. В таблицах и справочниках кнопки «Добавить», «Удалить» и «Изменить» расположены слева под счётчиком записей и доступны по правам роли. Для изменения и удаления требуется выбрать строку. Внешние ключи показываются под читаемыми названиями и выбираются из списка. Системный идентификатор формируется PostgreSQL. В новой карточке интерфейс заполняет все редактируемые поля. Для внешнего ключа выбирается первая доступная запись справочника. Если подходящих записей нет, интерфейс сообщает об этом в списке. Перед созданием записи с обязательной ссылкой нужно заполнить соответствующий справочник. Для ФИО и названий подставляются образцы, для телефона, электронной почты и ссылок применяются учебные значения. Числовые поля, даты и перечисления получают значения своего типа. У участника по умолчанию выбран 11-й класс, очный формат, нулевой балл и сертификат участника. У мастер-класса установлены текущая локальная дата, очный формат, возраст 15 лет и вместимость 25 человек. При редактировании форма показывает сохранённые значения, в том числе пустые необязательные поля. Пользователь может добавить несколько условий по одному или разным столбцам и указать порядок полей сортировки. Для чисел и дат доступны сравнения, для текста — поиск подстроки, для допускающих NULL столбцов — проверка заполненности. Для ссылочного поля можно отфильтровать записи по названию связанного объекта. Диалог удаления содержит кнопки «Отмена» и «Удалить». При нарушении внешнего ключа PostgreSQL возвращает SQLSTATE 23503, а приложение объясняет, что на запись ссылаются другие строки.

    В разделе «Документы» готовые запросы выбираются в списке «Запрос». SQL отображается построчно приглушённым цветом и доступен для чтения. При выборе «Свой запрос» открывается пустое поле с подсказкой «Введите запрос SELECT». По команде «Выполнить» выводятся столбцы и строки. При пустом ответе интерфейс показывает заголовки результата и сообщение об отсутствии строк. Ошибка синтаксиса или доступа отображается под редактором. Результат сохраняется в CSV с UTF-8 BOM. В разделе таблиц и в справочниках экспорт использует применённые условия и порядок строк для всей выборки.

    В аналитике оператор выбирает начало и конец периода. Графики пересчитываются по команде «Применить» или «Обновить» и каждые 15 секунд при открытой странице. PNG сохраняет текущее изображение выбранного графика. При экспорте в PDF это изображение помещается на страницу. Настройки темы, размера текста и плотности таблиц хранятся локально. Актуальный интерфейс и последовательность действий приведены в приложении А.
    """)
    r.heading(2,"4.2 Алгоритмы и обработка ошибок")
    r.heading(3,"4.2.1 Авторизация и работа с таблицами")
    r.paragraphs("""
    Учётные пары проверяет PostgreSQL. Системный каталог pg_authid содержит проверочные значения SCRAM-SHA-256. При отказе в проверке пароля сервис вызывает app_auth.login_exists для определения причины. Служебная роль может проверить наличие указанного логина. Пункты меню выбираются по session_role и role_permission.

    Перед CRUD выполняются прикладная проверка разрешения и проверка привилегии PostgreSQL. Имена полей берутся из системного каталога и экранируются. Значения передаются через параметры. Поиск использует подстроку в текстовом представлении каждого столбца, включая доступные подписи внешних ключей. К условиям общего поиска добавляются фильтры по столбцам, объединённые логическим AND. Операторы выбираются из фиксированного набора. Числа и даты сравниваются в типе PostgreSQL, для строк доступны текстовые операции. Список выражений ORDER BY формируется по порядку, указанному в форме. Для ссылочных столбцов используется доступная подпись, а первичный ключ завершает сортировку для устойчивого порядка при подгрузке. Интерфейс запрашивает до 100 строк за один вызов и добавляет следующую порцию при прокрутке к концу списка. Повторный поиск или применение фильтра загружают новый список с начала. UPDATE и DELETE используют полный первичный ключ, включая отдельный идентификатор каждой связующей записи. Для добавления и изменения проверяются обязательность, длина, форматы и диапазоны значений. PostgreSQL проверяет уникальность, внешние ключи и ограничения таблицы. При нарушении условия форма показывает сообщение и сохраняет введённые данные для исправления.

    Перед операцией сервис проверяет состояние соединения и при необходимости восстанавливает его под текущей учётной записью. Если соединение прервалось во время записи, оператор получает сообщение и проверяет результат операции.

    Новый пароль проверяется по правилам длины и состава. Действующий пароль проверяется новым подключением к PostgreSQL. Именно через это подключение выполняется смена SCRAM-пароля. До подтверждения старого пароля профиль не изменяется. События входа, выхода, записи, ошибочных операций, замены пароля и распределения фиксируются в журнале.
    """)
    r.heading(3,"4.2.2 Экспорт табличных данных")
    r.paragraphs("""
    При выгрузке из таблицы сервис заново строит запрос с применёнными фильтрами и сортировкой. Предел экспорта составляет 50 000 строк. Если выборка больше, приложение сообщает об ограничении. В конструкторе документов используется результат выполненного запроса. Ручной SQL выполняется в отдельном соединении под текущей ролью. PostgreSQL проверяет, что введён один SELECT, при объявлении курсора в транзакции READ ONLY. Оператор может использовать читающие выражения WITH. Выгрузка сохраняет строки, возвращённые запросом.

    Для CSV записывается маркер UTF-8 BOM и разделитель «точка с запятой». Значения, которые табличный процессор может принять за формулы, экранируются. Системный диалог предлагает имя файла с выбранным расширением.
    """)
    r.heading(3,"4.2.3 Распределение по мастер-классам")
    r.paragraphs("""
    Расчёт строит граф с истоком, участниками, мастер-классами и стоком. Дуга от истока к участнику пропускает одну единицу потока. Дуга от участника к мастер-классу добавляется при наличии сохранённого предпочтения и совпадении форматов, а её стоимость равна приоритету. Дуга от очного мастер-класса к стоку ограничена числом мест. Пропускная способность онлайн-занятия равна числу участников, чего достаточно для задачи.

    Сервис последовательно ищет путь наименьшей стоимости по остаточной сети. Обратные дуги позволяют перевести ранее назначенного участника на другое доступное занятие, если так удаётся распределить дополнительного участника или получить меньшую суммарную стоимость. После исчерпания путей рассчитан максимальный поток минимальной стоимости.

    Сервис выполняет расчёт в транзакции, синхронизирует доступ к входным таблицам и заменяет весь сохранённый набор назначений. При ошибке изменения откатываются. Для каждой строки сохраняются участник, мастер-класс, использованный приоритет и время расчёта. После изменения исходных данных пересчёт запускает уполномоченный сотрудник.
    """)
    r.p("Критерии алгоритма формализованы в формулах (1) и (2). Сначала максимизируется число назначений F, определяемое формулой (1)")
    r.formula("F = Σ x(i, j) → max,")
    r.p("где x(i, j) равно 1, если участник i назначен на мастер-класс j, и равно 0 в остальных случаях. При максимальном F минимизируется сумма приоритетов по формуле (2)")
    r.formula("C = Σ p(i, j) · x(i, j) → min,")
    r.p("где p(i, j) — сохранённый приоритет участника i для занятия j. Суммирование ведётся по совместимым парам с заданным предпочтением.")
    r.heading(2,"4.3 Процедуры, функции и модули",True)
    r.table("Основные программные операции",["Операция","Назначение"],[
        ("Login, ChangePassword","Вход и изменение пароля"),
        ("Meta, ReadTable, Write","Метаданные формы, фильтрация, сортировка, проверка прав и изменение карточек"),
        ("ExportTable, ExportSpreadsheet","Выгрузка отфильтрованной таблицы или результата запроса в CSV"),
        ("RunReport, RunSQL, ReadOnly","Выполнение готовых и одиночных запросов SELECT в транзакции чтения"),
        ("Analytics, ExportChart","Агрегирование показателей и сохранение PNG/PDF"),
        ("Assign, match, augment","Расчёт и запись распределения, поиск увеличивающего пути"),
        ("AttachConsent, Consent","Проверка формата, хранение и извлечение файла"),
        ("count_first_priority, count_preferences","Число первых приоритетов и число всех предпочтений"),
        ("session_role, login_exists","Определение прикладной роли и проверка наличия логина"),
        ("ModuleInvoke, ModuleFree","Вызов библиотеки через C ABI и освобождение результата"),
    ],[6.3,10.2],f"Назначение основных процедур и методов приведено в таблице {r.tables+1}. Выдержки реализации приведены в приложении Б.")
    r.p("Модуль tables проверяет поля основных таблиц, references — поля справочников, documents предоставляет шаблоны, analytics — описания графиков, utilities — проверку нового пароля. Представления v_master_class_statistics и v_dictation_results формируют агрегированное расписание предпочтений и выдачу по диктанту.")


def testing(r):
    r.heading(1,"5 Тестирование программного продукта")
    r.heading(2,"5.1 Стратегия и испытательная среда")
    r.paragraphs("""
    Для испытаний использована версия «Профориентационное мероприятие» из ветки codex/coursework-final [16]. Использованы модульные, интеграционные и сценарные проверки. Модульные проверки охватывают загрузку динамических библиотек, валидацию, защиту экспортируемых ячеек CSV и поиск назначения в ситуации, когда жадный выбор не даёт максимального числа участников. Для интеграционных проверок используется PostgreSQL 17 с отдельной учебной базой. Учебный набор для испытаний содержит 11 участников, 11 мастер-классов и 29 предпочтений.

    Сценарии интерфейса выполнены в Chromium через тестовый мост, передававший запросы тому же сервису Go и той же базе. Проверялись состояние форм, сообщения, доступность кнопок, расположение горизонтального меню и контраст элементов тёмной темы. Для текста заголовков, полей, подписей фильтра и таблицы вычислялось отношение яркостей переднего плана и фона. В проверенных сочетаниях оно составило не менее 4,5 к 1. В тестовой среде подтверждены форматы CSV, PNG и PDF. Команда make test собрала пять динамических библиотек Linux и выполнила интеграционные проверки. Для Windows выполнена кросс-сборка исполняемого файла x64 и пяти DLL. В таблицах экспорта библиотек найдены функции ModuleInvoke и ModuleFree.
    """)
    r.heading(2,"5.2 Сценарии и протокол испытаний")
    r.table("Протокол проверки учётных записей и прав",["№","Действие","Ожидаемый и фактический результат"],[
        ("1","Пустой пароль и неверный пароль","Пустое поле отмечено формой. Неверный пароль отклонён."),
        ("2","Вход семью учебными профилями","Получено меню каждого профиля. Доступные заготовки выполнены."),
        ("3","Волонтёр меняет участника или запускает расчёт","Обе операции отклонены. Интерфейс не показывает кнопку аналитики."),
        ("4","Координатор работает с карточкой преподавателя","Редактирование доступно, удаление недоступно. Функция подсчёта вызвана."),
        ("5","Вход с отсутствующим логином, неверным паролем и без соединения","Для каждого случая выведено отдельное сообщение."),
        ("6","Смена пароля с неверным и действующим паролем","Неверный старый пароль отклонён. После смены прежний пароль не действует."),
    ],[1,6.15,9.35],f"Результаты проверок входа и доступа приведены в таблице {r.tables+1}.")
    r.table("Протокол проверки данных и выходных форм",["№","Действие","Ожидаемый и фактический результат"],[
        ("7","Создать, найти, обновить и удалить город","Операции выполнены. Отклонены пустые значения при создании и изменении, неверные контакты и дата, NaN и повторное удаление. Для дубликата показано сообщение об уникальности."),
        ("8","Найти участников по подписи «Новосибирск»","Найдена одна запись на исходном наборе. Подстрока обработана как параметр."),
        ("9","Запустить шаблоны и ручной запрос","Шесть шаблонов отработали. Запрос без строк сохранил заголовки."),
        ("10","Ввести ошибочный SQL, несколько операторов, изменяющий WITH или SELECT INTO","Запрос отклонён на уровне приложения либо PostgreSQL."),
        ("11","Применить период 01.11–03.11.2026","В расписании три даты. Построено шесть графиков. Обратный период отклонён."),
        ("12","Сохранить результат и график","Подтверждены маркер UTF-8 BOM в CSV и сигнатуры PNG и PDF."),
        ("13","Пересчитать назначения","Получено 11 назначений, 0 пропусков, сумма приоритетов равна 13."),
        ("14","Прикрепить скан и получить его из базы","PDF возвращён без изменения байтов. Обычный текст отклонён."),
    ],[1,6.15,9.35],f"Операции с данными и экспорт проверены по таблице {r.tables+1}.",new_page=True)
    r.table("Протокол проверки интерфейса и сборки",["№","Проверка","Результат"],[
        ("15","Выбрать «Аудитории» в верхнем меню «Справочники»","Справочник открыт в основной области окна. Под таблицей видны счётчик записей и ряд кнопок действий."),
        ("16","Сменить тему и плотность строк","Применились сохранённые параметры интерфейса."),
        ("17","Кросс-сборка Windows и загрузка модулей Linux","Собраны EXE и пять DLL x64. Проверены экспорты ModuleInvoke и ModuleFree. Модульные проверки вызвали функции библиотек Linux через C ABI."),
        ("18","Открыть меню «Таблицы» при ширине 920 и 1350 пикселей","Навигация расположена в одну строку по центру окна. Список открывается до перехода. Escape закрывает список."),
        ("19","Проверить тёмную тему и оглавление встроенной справки","Контраст проверенных пар не ниже 4,5 к 1. Пункт оглавления переводит к соответствующему разделу."),
        ("20","В справочнике городов добавить, изменить и удалить контрольную запись","Изменение и удаление доступны после выбора строки. Отмена сохраняет запись. Город без ссылок удалён. При удалении города участника PostgreSQL вернул 23503, интерфейс показал причину."),
        ("21","Прокрутить справочник из 230 контрольных строк","После первых 100 строк при прокрутке загружены ещё 100 и 30. Последняя запись видна полностью."),
    ],[1,6.15,9.35],f"Проверки интерфейса и комплекта поставки приведены в таблице {r.tables+1}.")
    r.table("Протокол проверки фильтрации и экспорта CSV",["№","Проверка","Ожидаемый и фактический результат"],[
        ("22","Задать диапазон 01.11–02.11.2026 и возраст от 15 лет","Получено четыре мастер-класса. При сортировке по дате и возрасту первой выдана запись от 02.11.2026 с возрастом 16 лет."),
        ("23","Проверить экспорт при ограничении чтения одной строкой","Вызов ReadTable вернул одну строку. CSV содержит все четыре строки выборки и заголовки."),
        ("24","Фильтровать по названию города и заполненности балла","По городу «Новосибирск» и непустому баллу найдена одна запись. Неизвестный столбец отклонён."),
        ("25","Проверить экспорт CSV","Подтверждены заголовки, разделитель и защита ячеек от интерпретации в виде формул."),
    ],[1,6.15,9.35],f"Проверки фильтрации и экспорта приведены в таблице {r.tables+1}.",new_page=True)
    r.table("Протокол проверки физической модели и аналитики",["№","Проверка","Результат"],[
        ("26","Создание базы и обновление рабочей схемы","Системные каталоги показали одинаковые типы, обязательность и значения по умолчанию. В учебном наборе сохранены 11 участников, 11 мастер-классов и 29 предпочтений."),
        ("27","Проверка ключа предпочтений и вариантов класса","Ключ предпочтения — автоматически формируемое целое число. В списке класса 11 значений. Поиск номера аудитории выполняется по её отображаемому номеру."),
        ("28","Добавление занятия и ожидание автообновления","Количество занятий за 01.11–03.11.2026 изменилось с шести до семи. Точные значения доступны при раскрытии графика."),
        ("29","Изменение ширины окна и ошибки загрузки","График перерисован при сужении окна с 1350 до 760 пикселей. При ошибке загрузки показаны сообщение и последний полученный результат."),
    ],[1,6.15,9.35],f"Физическая модель и аналитическая панель проверены по таблице {r.tables+1}.",new_page=True)
    r.table("Протокол проверки редактора, форм и восстановления соединения",["№","Проверка","Результат"],[
        ("30","Переключиться между готовым запросом и собственным SQL","Готовый SQL занимает несколько строк и доступен для чтения. При выборе своего запроса поле пустое. Введённый SELECT выполняется."),
        ("31","Открыть формы добавления для таблиц и справочников","Все редактируемые поля заполнены на учебной базе. Участник сохранён с начальными значениями. Очищенное необязательное поле осталось пустым при редактировании."),
        ("32","Изменить ссылку согласия на некорректное значение","Изменение отклонено, выдано сообщение о формате ссылки."),
        ("33","Нажать «Выход» в верхней строке","Приложение возвращается к окну аутентификации. Кнопка доступна также при ширине 680 пикселей."),
        ("34","Принудительно завершить соединение PostgreSQL","Следующая операция открыла новое соединение и выполнилась без перезапуска приложения."),
    ],[1,6.15,9.35],f"Результаты проверки редактора, форм и восстановления соединения приведены в таблице {r.tables+1}.",new_page=True)
    r.structural("ЗАКЛЮЧЕНИЕ")
    r.paragraphs("""
    Разработано настольное приложение «Профориентационное мероприятие» для профориентационного мероприятия НГТУ. Спроектированы база данных варианта 31 и ролевая модель. Подготовлен учебный набор для проверки функций приложения. Настроены рабочие профили сотрудников, профиль наблюдателя, права администратора.

    Реализованы справочники, связующие таблицы, поиск по всем столбцам, сочетание фильтров, сортировка по нескольким полям и выгрузка CSV. Интерфейс включает горизонтальное меню выбора таблиц, документы с шаблонами и редактором SQL, шесть графиков, настройки оформления и смену пароля. Для участников предусмотрено хранение сканов согласий. Алгоритм распределения на учебном наборе сохранил назначения для всех 11 участников при сумме приоритетов 13.

    Модульные, интеграционные и сценарные проверки подтвердили работу с правами ролей, сохранение данных, получение документов и построение графиков. Для демонстрации предусмотрены сборка Windows x64 и запуск проекта на Arch Linux. Приложение ведёт результаты диктанта и типы сертификатов.

    Отчёт оформлен с учётом ГОСТ 7.32–2017 [17]. Библиографические описания приведены по ГОСТ Р 7.0.100–2018 [18]. Руководство пользователя и листинги включены в приложения А и Б.
    """)
    r.structural("СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ")
    for i, source in enumerate(SOURCES, 1):
        r.p(f"{i}. {source}", "Библиографическая запись")


def appendices(r):
    r.structural("ПРИЛОЖЕНИЕ А")
    r.p("Руководство пользователя", "Название приложения")
    r.heading(3,"А.1 Подготовка и запуск")
    r.paragraphs("""
    На Windows распакуйте комплект в папку, доступную для записи. Для работы интерфейса требуется Microsoft Edge WebView2 Runtime. Если преподаватель использует Docker Desktop, запустите его и откройте Launch-CareerEvent.cmd. Для автономного запуска поместите папку pgsql из официального архива PostgreSQL 17 Windows x64 Binaries рядом с CareerEvent.exe. Затем откройте тот же файл запуска. Скрипт подготовит локальную базу, при первом запуске предложит задать пароль manager_user, после чего запустит программу.

    На Arch Linux файл .env задаёт параметры экземпляра PostgreSQL. Пароль рабочего пользователя задаётся командой make password и хранится в PostgreSQL в форме проверочного значения SCRAM-SHA-256. После установки перечисленных в README зависимостей выполните make start. Для кросс-сборки используются make deps и make windows. Собранные файлы находятся в build/windows-x64. В обоих случаях меню и данные базы загружаются после входа.
    """)
    r.heading(3,"А.2 Вход в систему")
    r.list([
        "Введите логин и пароль и нажмите «Войти».",
    ],numbered=True)
    r.figure("manual/01_login.png","Компактное окно входа","показана форма входа.",True,8)
    r.heading(3,"А.3 Таблицы, справочники и карточки",True)
    r.p("В верхней строке нажмите «Таблицы» и выберите название в выпадающем списке. Для просмотра данных другой роли выйдите из профиля и войдите под её логином.")
    r.figure("manual/02_tables.png","Верхняя навигация и выпадающий список таблиц","показан раскрытый список таблиц руководителя перед переходом.",True)
    r.p("Выберите нужный справочник в выпадающем меню «Справочники» в верхней строке. Чтобы открыть другой справочник, выберите его в том же меню. Прокручивайте таблицу вниз, чтобы загрузить следующие записи. В строке поиска можно указывать части слов или числовых значений. Поиск по городу участников учитывает его название. Щелчок по заголовку столбца меняет направление сортировки.")
    r.figure("manual/03_references.png","Страница справочников","показан справочник аудиторий с выделенной строкой, счётчиком записей и кнопками действий.",True)
    r.figure("manual/11_search.png","Поиск участника по названию города","показан результат поиска по подписи внешнего ключа.",True)
    r.p("Откройте панель «Фильтры и сортировка». Нажмите «Добавить условие», выберите столбец, условие и значение. Для диапазона дат добавьте два условия по одному столбцу. В разделе сортировки добавьте столбцы в порядке их применения и задайте направление каждого. Нажмите «Применить». Чтобы убрать условия и сортировку, нажмите «Сбросить». Кнопка CSV сохраняет отфильтрованную выборку целиком с применённым порядком строк.")
    r.figure("manual/14_query_panel.png","Панель фильтрации и сортировки","показана панель условий фильтрации и порядка сортировки.",True)
    r.p("Слева под счётчиком «Записей» находятся кнопки «Добавить», «Удалить» и «Изменить». Чтобы добавить запись, нажмите «Добавить» и заполните обязательные поля со звёздочкой. В карточке участника выберите город и учебное заведение, укажите контакты, формат и ссылку на согласие. Для изменения выберите строку и нажмите «Изменить». Внесите правки и нажмите «Сохранить». В сохранённой карточке кнопки «Прикрепить скан» и «Сохранить скан» открывают выбор файла.")
    r.p("Форма добавления открывается с начальными значениями, включая поля с выбором из справочников. Проверьте каждое значение перед сохранением. Для реального участника замените учебные ФИО, контакты и ссылку на согласие фактическими данными. Необязательное поле можно очистить.")
    r.figure("manual/04_form.png","Форма нового участника","показаны обязательные поля и начальные значения.",True)
    r.p("Для удаления выберите строку таблицы, нажмите «Удалить» под счётчиком и подтвердите действие в диалоге. Если на запись ссылаются другие строки и внешний ключ запрещает удаление, появится сообщение «Нельзя удалить запись: на неё ссылаются другие записи».")
    r.figure("manual/10_delete.png","Подтверждение удаления","показан диалог подтверждения для записи справочника.",True)
    r.heading(3,"А.4 Документы и аналитика",True)
    r.p("В меню «Документы» выберите «Расписание мастер-классов». Таблица результата появится под редактором. Текст готового запроса разбит на строки. Чтобы ввести свой SQL, выберите «Свой запрос»: поле очистится. Например, введите SELECT name, event_date FROM master_class ORDER BY event_date и нажмите «Выполнить». Кнопка CSV сохраняет текущую таблицу результата. При импорте CSV в Excel при необходимости укажите UTF-8 и разделитель «точка с запятой».")
    r.figure("manual/05_documents.png","Расписание на экране документов","показаны выбранный шаблон, SQL и результат.",True)
    r.p("Откройте «Аналитика». Задайте начальную и конечную даты, нажмите «Применить». Для исходных данных удобно выбрать период с 01.11.2026 по 03.11.2026. Раскройте «Данные графика», чтобы посмотреть точные значения. Для сохранения используйте кнопку PNG или PDF у выбранного графика. «Обновить» перечитывает данные, «Сбросить» возвращает весь диапазон дат.")
    r.figure("manual/06_analytics.png","Аналитическая панель с фильтром","показаны границы периода и построенные диаграммы.",True)
    r.figure("manual/19_schedule_detail.png","Точные значения на графике расписания","показана таблица дат и количества мастер-классов.",True)
    r.figure("manual/16_dark_analytics.png","Аналитика в тёмной теме","показано оформление графиков, фильтра периода и показателей в тёмном режиме.",True)
    r.heading(3,"А.5 Настройки, пароль и распределение",True)
    r.p("В меню «Разное» откройте «Настройки», задайте размер текста, тему и плотность таблиц, нажмите «Применить». Для смены пароля выберите соответствующий пункт, введите старый пароль и дважды новый, затем нажмите «Изменить пароль». Для смены пользователя нажмите «Выход» в правом верхнем углу слева от имени пользователя.")
    r.figure("manual/15_dark_settings.png","Настройки интерфейса в тёмной теме","показаны три сохраняемых параметра.",True)
    r.figure("manual/12_password.png","Форма смены пароля","показаны поля действующего и нового паролей.",True)
    r.p("Руководитель выбирает «Распределение участников» в верхнем меню «Таблицы», нажимает «Пересчитать назначения» и подтверждает пересчёт. После завершения видны число назначений, число участников без назначения и сумма приоритетов. Выгрузку результата можно открыть шаблоном «Назначения на мастер-классы».")
    r.figure("manual/08_assignment.png","Результат распределения","показаны назначения и показатели расчёта на учебном наборе.",True)
    r.figure("manual/13_volunteer.png","Рабочее пространство волонтёра","показан набор разделов с правами просмотра.",True)
    r.heading(3,"А.6 Справочные материалы",True)
    r.p("Раскройте меню «Справка» и выберите «Руководство пользователя». В оглавлении встроенной справки нажмите название нужного раздела. Пункт «О программе» показывает назначение приложения и его программные компоненты.")
    r.figure("manual/18_help.png","Встроенное руководство пользователя","показано начало справочного раздела с иллюстрацией.",True)
    r.figure("manual/17_about.png","Экран «О программе»","показаны сведения о программном продукте.",True)
    r.heading(3,"А.7 Типовые ошибки",True)
    r.list([
        "При сообщении «такой логин не найден» проверьте написание выданного логина. При неверном пароле проверьте раскладку и повторите ввод. При отсутствии соединения проверьте запуск PostgreSQL и параметры подключения.",
        "Если приложение сообщает об отсутствии библиотеки, проверьте наличие папки plugins рядом с Windows-приложением. На Linux выполните make plugins.",
        "Если запись не сохраняется, проверьте поля со звёздочкой, диапазоны значений и существование выбранных справочников. Дубликаты телефонов и электронных адресов отклоняются.",
        "При отказе удалить справочную запись проверьте, какие карточки ссылаются на неё. Переназначьте ссылки, если это требуется по задаче.",
        "Проверьте права и синтаксис при ошибке SQL. Для широкого запроса используйте условия WHERE и LIMIT. При пустом результате проверьте даты и параметры.",
    ])
    r.structural("ПРИЛОЖЕНИЕ Б")
    r.p("Листинг основных элементов программы", "Название приложения")
    r.p("Приведены фрагменты исходного кода окончательной сборки. Перед каждым фрагментом указан файл проекта.")
    for label, filename, start, stop in [
        ("Б.1 Диагностика ошибок входа","internal/service/service.go","func diagnoseLogin(","func (s *Service) Login("),
        ("Б.2 SQL в транзакции чтения","internal/db/postgres.go","func (c *Conn) ReadOnly",""),
        ("Б.3 Построение назначения","internal/service/assignment.go","func match(","func (s *Service) Assign"),
        ("Б.4 Защищённое изменение записи","internal/service/service.go","func (s *Service) Write(","func (s *Service) reportSQL"),
        ("Б.5 Выражения для фильтрации","internal/service/table_query.go","func filterExpression(","func (s *Service) readTable"),
        ("Б.6 Экспорт в CSV","internal/service/spreadsheet.go","func (s *Service) ExportSpreadsheet(",""),
    ]:
        r.heading(3,label,not label.startswith("Б.1"))
        lines=(ROOT/filename).read_text().splitlines()
        first=next(i for i,line in enumerate(lines,1) if line.startswith(start))
        last=next((i-1 for i,line in enumerate(lines,1) if stop and line.startswith(stop)),len(lines))
        if label.startswith("Б.4"):
            last=first+32
        r.listing(filename,first,last)


def build(out, pages, toc_entries=None):
    r=Report(toc_entries)
    summary=set_up_report(r,pages)
    analysis(r)
    design(r)
    implementation(r)
    testing(r)
    appendices(r)
    summary.runs[0].text = f"Отчёт {pages} с., {r.figures+r.appendix_figures} рис., {r.tables} табл., {r.formulas} форм., {len(SOURCES)} источн., 2 прил."
    out.parent.mkdir(parents=True, exist_ok=True)
    r.save(out)
    print(f"{out} · {r.figures} main figures · {r.appendix_figures} appendix figures · {r.tables} tables")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output",type=Path)
    parser.add_argument("--pages",type=int,default=50)
    parser.add_argument("--toc-file", type=Path)
    args=parser.parse_args()
    entries=json.loads(args.toc_file.read_text()) if args.toc_file else None
    build(args.output,args.pages,entries)
