export const isDemo = () => !window.go?.main?.DesktopApp;
const participantRows = [
    { id: 1, last_name: 'Иванов', first_name: 'Иван', middle_name: 'Иванович', city_id: 1, educational_institution_id: 1, school_grade: 11, email: 'ivanov@example.test', phone: '+79130000001', participation_format: 'offline', consent_url: 'consent/1.pdf', dictation_score: 85, prize_name: 'Кружка', certificate_type: 'winner' },
    { id: 2, last_name: 'Петров', first_name: 'Пётр', middle_name: 'Петрович', city_id: 2, educational_institution_id: 2, school_grade: 10, email: 'petrov@example.test', phone: '+79130000002', participation_format: 'offline', consent_url: 'consent/2.pdf', dictation_score: 60, prize_name: 'Стикерпак', certificate_type: 'prize_winner' },
    { id: 3, last_name: 'Сидорова', first_name: 'Анна', middle_name: 'Сергеевна', city_id: 1, educational_institution_id: 3, school_grade: 11, email: 'anna@example.test', phone: '+79130000003', participation_format: 'online', consent_url: 'consent/3.pdf', dictation_score: 45, prize_name: null, certificate_type: 'participant' },
    { id: 4, last_name: 'Кузнецов', first_name: 'Максим', middle_name: 'Андреевич', city_id: 3, educational_institution_id: 1, school_grade: 10, email: 'max@example.test', phone: '+79130000004', participation_format: 'offline', consent_url: 'consent/4.pdf', dictation_score: 92, prize_name: 'Кружка', certificate_type: 'winner' },
    { id: 5, last_name: 'Орлова', first_name: 'Мария', middle_name: 'Олеговна', city_id: 1, educational_institution_id: 2, school_grade: 9, email: 'orlovam@example.test', phone: '+79130000005', participation_format: 'online', consent_url: 'consent/5.pdf', dictation_score: 73, prize_name: 'Стикерпак', certificate_type: 'prize_winner' },
    { id: 6, last_name: 'Смирнов', first_name: 'Алексей', middle_name: 'Владимирович', city_id: 2, educational_institution_id: 2, school_grade: 11, email: 'alex@example.test', phone: '+79130000006', participation_format: 'offline', consent_url: 'consent/6.pdf', dictation_score: 54, prize_name: null, certificate_type: 'participant' },
];
const workshopRows = [{ id: 1, name: 'Нейронные сети', description: 'Основы нейросетевых моделей', target_age: 15, max_participants: 25, event_date: '2026-11-27', event_format: 'offline', stream_url: null }, { id: 2, name: 'Микроконтроллеры', description: 'Практикум с микроконтроллерами', target_age: 14, max_participants: 20, event_date: '2026-11-28', event_format: 'offline', stream_url: null }, { id: 3, name: 'Веб-программирование', description: 'Введение в браузерные приложения', target_age: 15, max_participants: null, event_date: '2026-11-29', event_format: 'online', stream_url: 'https://example.org/stream' }, { id: 4, name: 'Кибербезопасность', description: 'Основы защиты', target_age: 16, max_participants: 30, event_date: '2026-12-01', event_format: 'offline', stream_url: null }];
const store = { participant: participantRows, master_class: workshopRows, city: [{ id: 1, name: 'Новосибирск' }, { id: 2, name: 'Бердск' }, { id: 3, name: 'Искитим' }], educational_institution: [{ id: 1, name: 'МБОУ СОШ №1' }, { id: 2, name: 'Лицей №3' }, { id: 3, name: 'Гимназия №2' }], classroom: [{ id: 1, room_number: '101' }, { id: 2, room_number: '202' }], position: [{ id: 1, name: 'Доцент' }], structural_unit: [{ id: 1, name: 'Кафедра АСУ' }], workplace: [{ id: 1, organization_type: 'ВУЗ', organization_name: 'НГТУ' }], academic_degree: [{ id: 1, name: 'Кандидат технических наук' }], study_group: [{ id: 1, name: 'АВТ-414' }], specialty: [{ id: 1, name: 'Программная инженерия' }], faculty: [{ id: 1, name: 'АВТФ' }], teacher: [{ id: 1, position_id: 1, structural_unit_id: 1, workplace_id: 1, last_name: 'Морозов', first_name: 'Игорь', middle_name: 'Петрович', academic_title: 'Доцент' }], volunteer: [{ id: 1, study_group_id: 1, specialty_id: 1, faculty_id: 1, last_name: 'Соколов', first_name: 'Дмитрий', middle_name: null, course_number: 3 }], participant_preference: [{ participant_id: 1, master_class_id: 1, priority: 5 }, { participant_id: 2, master_class_id: 2, priority: 4 }], master_class_classroom: [{ master_class_id: 1, classroom_id: 1 }], master_class_teacher: [{ master_class_id: 1, teacher_id: 1 }], teacher_academic_degree: [{ teacher_id: 1, academic_degree_id: 1 }], master_class_volunteer: [{ master_class_id: 1, volunteer_id: 1 }] };
const names = { participant: 'Участники', master_class: 'Мастер-классы', teacher: 'Преподаватели', volunteer: 'Волонтёры', city: 'Города', educational_institution: 'Учебные заведения', classroom: 'Аудитории', position: 'Должности', structural_unit: 'Подразделения', workplace: 'Места работы', academic_degree: 'Учёные степени', study_group: 'Учебные группы', specialty: 'Специальности', faculty: 'Факультеты', participant_preference: 'Предпочтения участников', master_class_classroom: 'Аудитории мастер-классов', master_class_teacher: 'Преподаватели мастер-классов', teacher_academic_degree: 'Степени преподавателей', master_class_volunteer: 'Волонтёры мастер-классов' };
const docTitles = ['Реестр участников', 'Расписание мастер-классов', 'Предпочтения участников', 'Результаты цифрового диктанта', 'Преподаватели и места работы'];
const docNames = ['participants', 'workshops', 'preferences', 'dictation', 'staff'];
export function menuDemo(role = 'manager') {
    const res = [];
    let n = 1;
    const add = (parent, caption, module, handler, entity, rights = '1111') => { const id = n++; res.push({ id, parent, caption, module, handler, entity, read: rights[0] === '1', create: rights[1] === '1', update: rights[2] === '1', delete: rights[3] === '1' }); return id; };
    const t = add(0, 'Таблицы', '', '', '', '1000'), ref = add(0, 'Справочники', '', '', '', '1000'), docs = add(0, 'Документы', '', '', '', '1000'), ana = add(0, 'Аналитика', 'analytics', 'analytics', '', '1000'), misc = add(0, 'Разное', '', '', '', '1000'), help = add(0, 'Справка', '', '', '', '1000');
    for (const [key, label] of Object.entries(names)) {
        const basic = ['participant', 'master_class', 'teacher', 'volunteer', 'participant_preference', 'master_class_classroom', 'master_class_teacher', 'teacher_academic_degree', 'master_class_volunteer'].includes(key);
        const allowed = role === 'manager' || (role === 'registrar' && ['participant', 'educational_institution'].includes(key)) || (role === 'coordinator' && ['master_class', 'teacher', 'volunteer'].includes(key)) || (role === 'volunteer' && ['participant', 'educational_institution', 'master_class', 'teacher'].includes(key)) || (role === 'teacher' && ['participant', 'master_class'].includes(key));
        if (allowed)
            add(basic ? t : ref, label, basic ? 'tables' : 'references', 'table', key, role === 'volunteer' || role === 'teacher' ? '1000' : '1111');
    }
    docNames.forEach((s, i) => add(docs, docTitles[i], 'documents', 'report', s, '1000'));
    add(docs, 'SQL-конструктор', 'documents', 'query', '', '1000');
    add(misc, 'Настройка', 'utilities', 'settings', '', '1000');
    add(misc, 'Сменить пароль', 'utilities', 'password', '', '1000');
    add(misc, 'Выход', 'utilities', 'logout', '', '1000');
    add(help, 'Руководство пользователя', 'utilities', 'help', '', '1000');
    add(help, 'О программе', 'utilities', 'about', '', '1000');
    if (role !== 'manager')
        return res.filter(x => x.id !== ana);
    return res;
}
const params = (v) => v;
const fakeReport = (name) => {
    let cols = [];
    let rows = [];
    if (name === 'participants') {
        cols = ['id', 'participant', 'city', 'school', 'school_grade', 'participation_format'];
        rows = participantRows.map(p => ({ id: p.id, participant: `${p.last_name} ${p.first_name}`, city: store.city.find(c => c.id === p.city_id)?.name ?? '', school: store.educational_institution.find(c => c.id === p.educational_institution_id)?.name ?? '', school_grade: p.school_grade, participation_format: p.participation_format }));
    }
    else if (name === 'workshops') {
        cols = ['name', 'event_date', 'event_format', 'max_participants'];
        rows = workshopRows.map(p => Object.fromEntries(cols.map(c => [c, p[c]])));
    }
    else if (name === 'dictation') {
        cols = ['participant', 'dictation_score', 'certificate_type'];
        rows = participantRows.map(p => ({ participant: `${p.last_name} ${p.first_name}`, dictation_score: p.dictation_score, certificate_type: p.certificate_type }));
    }
    else if (name === 'preferences') {
        cols = ['participant', 'workshop', 'priority'];
        rows = [{ participant: 'Иванов Иван', workshop: 'Нейронные сети', priority: 5 }, { participant: 'Петров Пётр', workshop: 'Микроконтроллеры', priority: 4 }];
    }
    else {
        cols = ['workshop', 'teacher', 'workplace'];
        rows = [{ workshop: 'Нейронные сети', teacher: 'Морозов Игорь', workplace: 'НГТУ' }];
    }
    return { columns: cols, rows, total: rows.length };
};
const demo = {
    async Login(_host, _port, _db, user, _password, _ssl) { const role = user.includes('volunteer') ? 'volunteer' : user.includes('teacher') ? 'teacher' : user.includes('registrar') ? 'registrar' : user.includes('coordinator') ? 'coordinator' : 'manager'; return { username: user || 'manager_user', role, menu: menuDemo(role) }; },
    async Logout() { }, async Menu() { return menuDemo(); },
    async Meta(table) {
        const rows = store[table] ?? [];
        const first = rows[0] ?? { id: 1, name: '' };
        const cols = Object.keys(first).map(c => ({ name: c, type: typeof first[c] === 'number' ? 'integer' : 'character varying', nullable: !['id', 'name', 'last_name', 'first_name'].includes(c), default: '', identity: c === 'id', primary: c === 'id' || (table.includes('preference') && c.endsWith('_id')), foreign: c.endsWith('_id') ? c.replace(/_id$/, '') : '' }));
        if (!cols.length)
            cols.push({ name: 'id', type: 'bigint', nullable: false, default: '', identity: true, primary: true, foreign: '' });
        const opts = {};
        for (const c of cols) {
            let r = store[c.foreign];
            if (r) {
                opts[c.name] = r.map(x => ({ value: String(x.id), label: String(x.name ?? x.room_number ?? (x.last_name && x.first_name ? `${x.last_name} ${x.first_name}` : x.id)) }));
            }
        }
        return { name: table, columns: cols, options: opts, canRead: true, canCreate: true, canUpdate: true, canDelete: true };
    },
    async Read(table, search, sort, desc, limit, offset) { let rows = [...(store[table] ?? [])]; if (search)
        rows = rows.filter(r => Object.values(r).some(v => String(v).toLowerCase().includes(search.toLowerCase()))); if (sort)
        rows.sort((a, b) => String(a[sort] ?? '').localeCompare(String(b[sort] ?? ''), 'ru', { numeric: true }) * (desc ? -1 : 1)); return { columns: Object.keys(rows[0] ?? store[table]?.[0] ?? {}), rows: rows.slice(offset, offset + limit), total: rows.length }; },
    async Write(table, action, values, key) { const rows = store[table]; if (!rows)
        throw Error('Нет таблицы'); if (action === 'create') {
        rows.push({ ...values, id: Math.max(0, ...rows.map(x => Number(x.id) || 0)) + 1 });
    }
    else {
        const idx = rows.findIndex(x => Object.keys(key).every(k => String(x[k]) === String(key[k])));
        if (idx < 0)
            throw Error('Запись не найдена');
        if (action === 'delete')
            rows.splice(idx, 1);
        else
            Object.assign(rows[idx], values);
    } },
    async RunReport(name) { return fakeReport(name); },
    async RunSQL(sql) { if (!/^\s*(SELECT|WITH)\b/i.test(sql) || sql.includes(';'))
        throw Error('Разрешён только один запрос SELECT'); return fakeReport('participants'); },
    async Analytics(start, end) {
        const charts = [
            { key: 'formats', title: 'Форматы участия', kind: 'doughnut', labels: ['Очный', 'Онлайн'], values: [4, 2], dated: false },
            { key: 'cities', title: 'Участники по городам', kind: 'bar', labels: ['Новосибирск', 'Бердск', 'Искитим'], values: [3, 2, 1], dated: false },
            { key: 'schedule', title: 'Мастер-классы по датам', kind: 'line', labels: ['27.11', '28.11', '29.11', '01.12'], values: [1, 1, 1, 1], dated: true },
            { key: 'popular', title: 'Популярность мастер-классов', kind: 'bar', labels: ['Нейронные сети', 'Микроконтроллеры', 'Веб', 'Кибербезопасность'], values: [5, 4, 3, 2], dated: true },
            { key: 'scores', title: 'Результаты цифрового диктанта', kind: 'bar', labels: ['0–39', '40–59', '60–79', '80+'], values: [0, 2, 2, 2], dated: false },
            { key: 'priorities', title: 'Приоритеты мастер-классов', kind: 'doughnut', labels: ['1', '2', '3', '4', '5'], values: [2, 2, 3, 4, 5], dated: false }
        ];
        return { charts, updated: new Date().toISOString() };
    },
    async ChangePassword(old, updated) { if (old.length === 0 || updated.length < 10)
        throw Error('Пароль должен содержать не менее 10 символов'); },
    async ExportCSV(columns, rows) { const text = [columns.join(';'), ...rows.map(row => columns.map(col => `"${String(row[col] ?? '').replaceAll('"', '""')}"`).join(';'))].join('\n'); downloadBlob(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), 'career-export.csv'); },
    async ExportChart(name, data, kind) { if (kind === 'png') {
        downloadURL(data, name + '.png');
    }
    else {
        window.alert('В браузерном демо PDF сохраняется только через Wails на десктопе.');
    } }
};
export function downloadURL(data, name) { const a = document.createElement('a'); a.href = data; a.download = name; document.body.append(a); a.click(); a.remove(); }
function downloadBlob(b, name) { const link = URL.createObjectURL(b); downloadURL(link, name); setTimeout(() => URL.revokeObjectURL(link), 500); }
export async function api(method, ...args) { const native = window.go?.main?.DesktopApp; if (native) {
    const fn = native[method];
    if (!fn)
        throw Error('Метод Wails недоступен: ' + method);
    return await fn(...args);
} ; return await demo[method](...args); }
