import { api, isDemo } from './bridge.js';
import { renderChart } from './charts.js';
const root = document.getElementById('app');
const icons = { home: '⌂', table: '▤', reference: '▦', documents: '▤', analytics: '◴', settings: '⚙', help: '?', logout: '↪', user: '◉' };
const roleNames = { manager: 'Руководитель мероприятия', coordinator: 'Координатор мастер-классов', registrar: 'Регистратор участников', volunteer: 'Волонтёр', teacher: 'Преподаватель' };
const fieldNames = { id: 'ID', name: 'Название', last_name: 'Фамилия', first_name: 'Имя', middle_name: 'Отчество', school_grade: 'Класс', email: 'E-mail', phone: 'Телефон', participation_format: 'Формат участия', consent_url: 'Согласие', dictation_score: 'Балл диктанта', prize_name: 'Приз', certificate_type: 'Сертификат', educational_institution_id: 'Учебное заведение', city_id: 'Город', event_date: 'Дата проведения', event_format: 'Формат', target_age: 'Возраст', max_participants: 'Вместимость', stream_url: 'Ссылка на трансляцию', description: 'Описание', priority: 'Приоритет', master_class_id: 'Мастер-класс', participant_id: 'Участник', teacher_id: 'Преподаватель', classroom_id: 'Аудитория', room_number: 'Аудитория', workplace_id: 'Место работы', position_id: 'Должность', structural_unit_id: 'Подразделение', faculty_id: 'Факультет', specialty_id: 'Специальность', study_group_id: 'Учебная группа', academic_degree_id: 'Учёная степень', organization_type: 'Тип организации', organization_name: 'Организация', academic_title: 'Учёное звание', course_number: 'Курс' };
let user = null;
let screen = { kind: 'home' };
let meta = null;
let result = { columns: [], rows: [], total: 0 };
let sortCol = '';
let descending = false;
let search = '';
let page = 0;
let timer;
let lastDashboard = null;
let activeReport = 'participants';
let reportSQL = 'SELECT * FROM participant LIMIT 20';
let size = Number(localStorage.getItem('career-font') || 14);
function esc(s) { return String(s ?? '—').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'); }
const el = (selector) => document.querySelector(selector);
const input = (selector) => document.querySelector(selector);
function toast(message) { document.querySelector('.toast')?.remove(); const div = document.createElement('div'); div.className = 'toast'; div.textContent = message; document.body.append(div); setTimeout(() => div.remove(), 4500); }
function errView(e) { let msg = e instanceof Error ? e.message : String(e); return msg.replace(/^(error: )/i, ''); }
function loading(message = 'Загрузка данных...') { const p = el('#work'); if (p)
    p.innerHTML = `<div class="card card-pad">${esc(message)}</div>`; }
const role = () => user?.role ?? 'manager';
const greeting = () => ({ manager: 'Управление мероприятием', coordinator: 'Организация мастер-классов', registrar: 'Регистрация участников', volunteer: 'Рабочее пространство волонтёра', teacher: 'Рабочее пространство преподавателя' }[role()] || 'Информационная система');
function icon(name) { return `<span style="width:19px;display:inline-block;text-align:center;font-size:17px">${icons[name] || '○'}</span>`; }
function layout() {
    if (!user)
        return renderLogin();
    const menu = user.menu.filter(m => m.read);
    const roots = menu.filter(m => m.parent === 0 || !menu.some(p => p.id === m.parent));
    let nav = `<div class="nav-section">РАБОЧЕЕ ПРОСТРАНСТВО</div><button class="nav-btn ${screen.kind === 'home' ? 'active' : ''}" data-nav="home">${icon('home')}<span>Обзор</span></button>`;
    for (const top of roots) {
        const children = menu.filter(m => m.parent === top.id);
        if (top.caption === 'Таблицы' || top.caption === 'Справочники' || top.caption === 'Документы') {
            nav += `<div class="nav-parent">${esc(top.caption)}</div>`;
            for (const item of children)
                nav += `<button class="nav-btn child ${screen.item?.id === item.id ? 'active' : ''}" data-id="${item.id}">${icon(item.handler === 'table' ? 'table' : 'documents')}<span>${esc(item.caption)}</span></button>`;
        }
        else if (top.caption === 'Аналитика') {
            nav += `<button class="nav-btn ${screen.kind === 'analytics' ? 'active' : ''}" data-id="${top.id}">${icon('analytics')}<span>Аналитика</span></button>`;
        }
        else if (top.caption === 'Разное' || top.caption === 'Справка') {
            nav += `<div class="nav-parent">${esc(top.caption)}</div>`;
            for (const item of children)
                nav += `<button class="nav-btn child ${screen.item?.id === item.id ? 'active' : ''}" data-id="${item.id}">${icon(item.handler === 'help' ? 'help' : item.handler === 'logout' ? 'logout' : 'settings')}<span>${esc(item.caption)}</span></button>`;
        }
    }
    root.innerHTML = `<div class="app-layout"><aside class="sidebar"><div class="brand"><div class="brand-icon">CE</div><div class="brand-text">CareerEvent<span class="brand-sub">INFORMATION SYSTEM</span></div></div>${nav}<div class="sidebar-foot"><div class="profile"><div class="avatar">${esc(user.username.slice(0, 2).toUpperCase())}</div><div class="profile-text"><b>${esc(user.username)}</b><small>${esc(roleNames[user.role] || user.role)}</small></div></div></div></aside><main class="main"><header class="topbar"><div class="breadcrumbs">Профориентационное мероприятие &nbsp; / &nbsp; <b id="crumb">Обзор</b></div><div class="top-right">${isDemo() ? '<span class="tag warning">ДЕМО · вымышленные данные</span>' : '<span><i class="live-dot"></i>PostgreSQL</span>'}<span class="tag">${esc(roleNames[user.role] || user.role)}</span></div></header><div class="page fade" id="work"></div></main></div>`;
    document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => navigate({ kind: b.dataset.nav || 'home' }));
    document.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { const m = menu.find(x => x.id === Number(b.dataset.id)); if (m)
        navigate({ kind: m.handler === 'analytics' ? 'analytics' : m.handler || 'home', item: m }); });
    renderScreen();
}
function renderLogin() {
    root.innerHTML = `<div class="auth-page"><section class="auth-art"><div class="brand" style="border:0;padding:0"><div class="brand-icon">CE</div><div class="brand-text">CareerEvent<span class="brand-sub">INFORMATION SYSTEM</span></div></div><h1>Технологии для<br>будущих специалистов.</h1><p>Единое рабочее пространство для управления профориентационными мероприятиями, участниками и мастер-классами.</p><div class="auth-art-foot">НГТУ · Кафедра автоматизированных систем управления · 2026</div></section><div class="auth-form-panel"><form class="auth-form" id="login-form"><div class="kicker">ДОБРО ПОЖАЛОВАТЬ</div><h2>Вход в систему</h2><p>Авторизуйтесь под своей учётной записью PostgreSQL для получения доступа к функциям системы.</p><div class="form-item"><label>Сервер PostgreSQL</label><input class="field" id="host" value="127.0.0.1" required></div><div class="form-grid"><div class="form-item"><label>Порт</label><input class="field" id="port" value="5432" required></div><div class="form-item"><label>База данных</label><input class="field" id="database" value="career_event_db" required></div></div><div class="form-item"><label>Логин</label><input class="field" id="username" value="manager_user" required></div><div class="form-item"><label>Пароль</label><input class="field" type="password" id="password" placeholder="Пароль пользователя БД" ${isDemo() ? '' : 'required'}></div><div class="form-item"><label>SSL</label><select class="field" id="ssl"><option value="prefer">prefer (локально)</option><option value="require">require (защищённое соединение)</option><option value="disable">disable (только доверенная сеть)</option></select></div><div id="auth-error"></div><button class="button primary login-button" type="submit">Войти в систему &nbsp; →</button><div class="auth-note">${isDemo() ? 'Веб-предпросмотр: база данных не подключена. Можно войти с пустым паролем, чтобы посмотреть интерфейс. Реальная программа Wails проверяет учётные данные PostgreSQL.' : 'Пароль не сохраняется на диск; права дополнительно контролируются СУБД PostgreSQL.'}</div></form></div></div>`;
    document.getElementById('login-form').addEventListener('submit', async (ev) => { ev.preventDefault(); const b = document.querySelector('#login-form button[type=submit]'); b.disabled = true; try {
        user = await api('Login', input('#host').value, input('#port').value, input('#database').value, input('#username').value, input('#password').value, input('#ssl').value);
        screen = { kind: 'home' };
        layout();
    }
    catch (e) {
        el('#auth-error').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    }
    finally {
        b.disabled = false;
    } });
}
function navigate(to) { if (timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
} screen = to; sortCol = ''; descending = false; search = ''; page = 0; meta = null; result = { columns: [], rows: [], total: 0 }; layout(); }
function header(title, description, kicker) { el('#crumb').textContent = title; return `<div class="kicker">${esc(kicker)}</div><h1>${esc(title)}</h1><p class="lead">${esc(description)}</p>`; }
function renderScreen() { if (screen.kind === 'home')
    home();
else if (screen.kind === 'table')
    void tableScreen();
else if (screen.kind === 'report' || screen.kind === 'query')
    void docScreen();
else if (screen.kind === 'analytics')
    void analyticsScreen();
else if (screen.kind === 'settings')
    settings();
else if (screen.kind === 'password')
    password();
else if (screen.kind === 'help')
    help();
else if (screen.kind === 'about')
    about();
else if (screen.kind === 'logout')
    void logout();
else
    home(); }
function home() { const r = user; const shortcuts = r.menu.filter(m => m.handler === 'table').slice(0, 3); el('#work').innerHTML = header(greeting(), 'Информационная система профориентационного мероприятия · вариант 31', 'ГЛАВНАЯ') + `<div class="cards"><div class="card stat"><div class="ico">♙</div><h2>19</h2><p>таблиц предметной области</p></div><div class="card stat"><div class="ico">◉</div><h2>5</h2><p>функциональных ролей</p></div><div class="card stat"><div class="ico">▥</div><h2>5</h2><p>шаблонов выходных документов</p></div><div class="card stat"><div class="ico">◴</div><h2>6</h2><p>аналитических визуализаций</p></div></div><div class="card card-pad"><h3>Быстрый доступ</h3><p class="lead" style="margin:7px 0 20px">Состав меню автоматически определяется правами текущего пользователя.</p><div class="row" style="flex-wrap:wrap">${shortcuts.map(m => `<button class="button" data-quick="${m.id}">${esc(m.caption)} →</button>`).join('')} ${r.role === 'manager' ? '<button class="button primary" data-go-analytics>Открыть аналитику ↗</button>' : ''}</div></div><p class="footer-note">Обновление данных производится непосредственно в PostgreSQL; ограничения CRUD действуют на уровне приложения и СУБД.</p>`; document.querySelectorAll('[data-quick]').forEach(b => b.onclick = () => { const item = r.menu.find(x => x.id === Number(b.dataset.quick)); navigate({ kind: 'table', item }); }); document.querySelector('[data-go-analytics]')?.addEventListener('click', () => navigate({ kind: 'analytics' })); }
async function tableScreen() { const m = screen.item; loading(); try {
    meta = await api('Meta', m.entity);
    await refreshTable();
}
catch (e) {
    el('#work').innerHTML = header(m.caption, 'Просмотр данных', 'ТАБЛИЦЫ И СПРАВОЧНИКИ') + `<div class="err">${esc(errView(e))}</div>`;
} }
function lookup(column, v) { if (!meta)
    return String(v ?? '—'); const choice = meta.options[column]?.find(o => o.value === String(v)); return choice?.label || String(v ?? '—'); }
function renderDataTable(r) { if (!r.columns.length)
    return `<div class="card card-pad">Таблица не содержит доступных данных.</div>`; return `<div class="card"><div class="table-wrap"><table class="data"><thead><tr>${r.columns.map(c => `<th><button class="action" data-sort="${esc(c)}" style="color:inherit">${esc(fieldNames[c] || c)} ${sortCol === c ? (descending ? '↓' : '↑') : '↕'}</button></th>`).join('')}<th>Действие</th></tr></thead><tbody>${r.rows.map((row, i) => `<tr>${r.columns.map(c => `<td title="${esc(row[c])}">${esc(lookup(c, row[c]))}</td>`).join('')}<td><button class="action" data-edit="${i}">Изменить</button></td></tr>`).join('')}</tbody></table></div><div class="pagination"><span>Записей: ${r.total}. Показано: ${r.rows.length}</span><div class="row"><button class="button" data-prev ${page === 0 ? 'disabled' : ''}>Назад</button><span>Стр. ${page + 1}</span><button class="button" data-next ${(page + 1) * 100 >= r.total ? 'disabled' : ''}>Вперёд</button></div></div></div>`; }
async function refreshTable() {
    if (!meta)
        return;
    const m = screen.item;
    result = await api('Read', m.entity, search, sortCol, descending, 100, page * 100);
    el('#work').innerHTML = header(m.caption, `Таблица public.${m.entity} · поиск, сортировка, редактирование и контроль привилегий`, 'РАБОТА С ДАННЫМИ') + `<div class="toolbar"><div class="row"><input class="field search" id="search" placeholder="Поиск по всем столбцам..." value="${esc(search)}"><button class="button" id="search-btn">Найти</button></div><div class="row"><button class="button" id="csv-btn">↓ CSV</button>${meta.canCreate ? '<button class="button primary" id="new-btn">＋ Добавить запись</button>' : ''}</div></div>` + renderDataTable(result) + `<p class="footer-note">Внешние ключи отображаются как названия, если текущая роль имеет разрешение на чтение справочника. Ошибки ограничений PostgreSQL не скрываются.</p>`;
    document.getElementById('search-btn').onclick = () => { search = input('#search').value; page = 0; void refreshTable(); };
    input('#search').onkeydown = ev => { if (ev.key === 'Enter') {
        search = input('#search').value;
        page = 0;
        void refreshTable();
    } };
    document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { if (sortCol === b.dataset.sort)
        descending = !descending;
    else {
        sortCol = b.dataset.sort;
        descending = false;
    } void refreshTable(); });
    document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editDialog(result.rows[Number(b.dataset.edit)], false));
    document.querySelector('#new-btn')?.addEventListener('click', () => editDialog(null, true));
    document.querySelector('[data-prev]')?.addEventListener('click', () => { page--; void refreshTable(); });
    document.querySelector('[data-next]')?.addEventListener('click', () => { page++; void refreshTable(); });
    document.getElementById('csv-btn').onclick = async () => { try {
        await api('ExportCSV', result.columns, result.rows);
        toast('Экспорт выполнен');
    }
    catch (e) {
        toast('Ошибка экспорта: ' + errView(e));
    } };
}
function defaults(name) { if (name === 'school_grade')
    return '11'; if (name === 'priority')
    return '3'; if (name === 'event_format' || name === 'participation_format')
    return 'offline'; if (name === 'target_age')
    return '15'; if (name === 'max_participants')
    return '25'; if (name === 'course_number')
    return '3'; if (name === 'certificate_type')
    return 'participant'; if (name === 'event_date')
    return new Date().toISOString().slice(0, 10); return ''; }
function editDialog(row, isNew) {
    if (!meta)
        return;
    const m = screen.item;
    if (!isNew && !meta.canUpdate) {
        toast('Нет права редактирования');
        return;
    }
    const mod = document.createElement('div');
    mod.className = 'modal-shade';
    const cols = meta.columns.filter(c => !(c.identity && isNew) && (!c.primary || isNew));
    const fields = cols.map(c => {
        const val = String(row?.[c.name] ?? (isNew ? defaults(c.name) : ''));
        let control = '';
        const enumValues = { event_format: ['offline', 'online'], participation_format: ['offline', 'online'], certificate_type: ['participant', 'winner', 'prize_winner'] };
        const opts = meta.options[c.name];
        if (opts?.length) {
            control = `<select class="field" name="${esc(c.name)}"><option value="">Выберите…</option>${opts.map(o => `<option value="${esc(o.value)}" ${o.value === val ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
        }
        else if (enumValues[c.name])
            control = `<select class="field" name="${esc(c.name)}">${enumValues[c.name].map(v => `<option value="${v}" ${v === val ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
        else if (c.name === 'description' || c.name === 'consent_url')
            control = `<textarea rows="2" class="field" name="${esc(c.name)}">${esc(val)}</textarea>`;
        else
            control = `<input class="field" name="${esc(c.name)}" type="${c.name === 'event_date' ? 'date' : c.type.includes('int') || c.type.includes('numeric') ? 'number' : 'text'}" value="${esc(val)}" ${!c.nullable && !c.default ? 'required' : ''}>`;
        return `<div class="form-item"><label>${esc(fieldNames[c.name] || c.name)}${!c.nullable ? ' *' : ''}</label>${control}<small>${esc(c.name)} · ${esc(c.type)}</small></div>`;
    }).join('');
    mod.innerHTML = `<div class="modal"><div class="modal-head"><h2>${isNew ? 'Новая запись' : 'Редактирование записи'}</h2><button class="close" id="close-dialog">×</button></div><p class="muted">${esc(m.caption)} · обязательные поля помечены *</p><form id="record-form"><div class="form-grid">${fields}</div><div id="form-error"></div><div class="modal-actions">${!isNew && meta.canDelete ? '<button type="button" class="button danger" id="delete-btn">Удалить</button>' : ''}<button type="button" class="button" id="cancel-btn">Отмена</button><button type="submit" class="button primary">${isNew ? 'Добавить' : 'Сохранить'}</button></div></form></div>`;
    document.body.append(mod);
    const close = () => mod.remove();
    document.getElementById('close-dialog').onclick = close;
    document.getElementById('cancel-btn').onclick = close;
    mod.addEventListener('click', ev => { if (ev.target === mod)
        close(); });
    const key = {};
    if (row)
        meta.columns.filter(c => c.primary).forEach(c => { key[c.name] = row[c.name]; });
    document.getElementById('record-form').addEventListener('submit', async (ev) => { ev.preventDefault(); const data = new FormData(ev.target); const val = {}; cols.forEach(c => { const s = String(data.get(c.name) ?? '').trim(); val[c.name] = s === '' && c.nullable ? null : s; }); try {
        await api('Write', m.entity, isNew ? 'create' : 'update', val, key);
        close();
        toast('Запись сохранена');
        await refreshTable();
    }
    catch (e) {
        el('#form-error').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    } });
    document.getElementById('delete-btn')?.addEventListener('click', async () => { if (!window.confirm('Удалить выбранную запись? Действие нельзя отменить.'))
        return; try {
        await api('Write', m.entity, 'delete', {}, key);
        close();
        toast('Запись удалена');
        await refreshTable();
    }
    catch (e) {
        el('#form-error').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    } });
}
async function docScreen() {
    const isQuery = screen.kind === 'query', m = screen.item;
    if (!isQuery) {
        activeReport = m?.entity || 'participants';
    }
    ;
    el('#work').innerHTML = header(isQuery ? 'Конструктор SQL-запросов' : m?.caption || 'Документы', 'Готовые выходные документы и безопасные SQL-запросы с экспортом результатов', 'ДОКУМЕНТЫ') + `<div class="card card-pad"><div class="toolbar"><div class="row"><label class="muted">Шаблон документа</label><select class="field" id="report-list"><option value="participants">Реестр участников</option><option value="workshops">Расписание мастер-классов</option><option value="preferences">Предпочтения</option><option value="dictation">Цифровой диктант</option><option value="staff">Преподаватели</option></select></div><button class="button primary" id="report-btn">Выполнить запрос</button></div><p class="muted">${isQuery ? 'Свой запрос выполняется в транзакции READ ONLY с ограничением времени 5 секунд.' : 'Шаблон SQL определяется модулем documents.'}</p>${isQuery ? `<textarea class="sql-box" id="query-text" spellcheck="false">${esc(reportSQL)}</textarea>` : ''}<div class="row" style="margin-top:15px"><button class="button" id="download-result">↓ Экспорт CSV</button><span class="muted" id="report-status"></span></div></div><div style="margin-top:20px" id="report-results"></div>`;
    const list = document.querySelector('#report-list');
    list.value = activeReport;
    list.onchange = () => { activeReport = list.value; };
    document.getElementById('report-btn').onclick = () => void loadReport(isQuery);
    document.getElementById('download-result').onclick = async () => { if (!result.columns.length) {
        toast('Нет результатов для экспорта');
        return;
    } try {
        await api('ExportCSV', result.columns, result.rows);
        toast('CSV сохранён');
    }
    catch (e) {
        toast(errView(e));
    } };
    await loadReport(isQuery);
}
async function loadReport(queryMode) { try {
    el('#report-status').textContent = 'Загрузка...';
    result = queryMode ? await api('RunSQL', (reportSQL = (document.querySelector('#query-text').value))) : await api('RunReport', activeReport);
    el('#report-status').textContent = `Строк: ${result.rows.length}`;
    el('#report-results').innerHTML = renderDataTable(result);
    document.querySelectorAll('[data-edit]').forEach(b => b.style.display = 'none');
    document.querySelectorAll('[data-sort]').forEach(b => b.disabled = true);
}
catch (e) {
    el('#report-results').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    el('#report-status').textContent = 'Ошибка';
} }
let filterFrom = '', filterTo = '';
async function analyticsScreen() {
    el('#work').innerHTML = header('Аналитика мероприятия', 'Динамические показатели и графики по данным PostgreSQL', 'ДАННЫЕ И АНАЛИТИКА') + `<div class="toolbar"><div class="filters"><label>Период мероприятий:</label><input type="date" class="field" id="period-from" value="${esc(filterFrom)}"><span class="muted">—</span><input type="date" class="field" id="period-to" value="${esc(filterTo)}"><button class="button primary" id="filter-btn">Применить</button><button class="button" id="reset-btn">Сбросить</button></div><button class="button" id="refresh-btn">⟳ Обновить</button></div><div class="cards" id="totals"></div><div id="chart-container" class="charts"><div class="card card-pad">Загрузка аналитики...</div></div><p class="footer-note" id="updated-note">Фильтр по датам применяется к мастер-классам, поскольку у участников в существующей модели нет поля даты регистрации. Остальные показатели отображаются за весь период. Автообновление каждые 15 секунд.</p>`;
    document.getElementById('filter-btn').onclick = () => { filterFrom = input('#period-from').value; filterTo = input('#period-to').value; void updateDashboard(); };
    document.getElementById('reset-btn').onclick = () => { filterFrom = ''; filterTo = ''; input('#period-from').value = ''; input('#period-to').value = ''; void updateDashboard(); };
    document.getElementById('refresh-btn').onclick = () => void updateDashboard();
    await updateDashboard();
    timer = window.setInterval(() => { if (screen.kind === 'analytics')
        void updateDashboard(true); }, 15000);
}
async function updateDashboard(silent = false) {
    try {
        lastDashboard = await api('Analytics', filterFrom, filterTo);
        const data = lastDashboard;
        const format = data.charts.find(c => c.key === 'formats');
        const city = data.charts.find(c => c.key === 'cities');
        const workshops = data.charts.find(c => c.key === 'schedule');
        const total = (a) => a.reduce((s, x) => s + Number(x), 0);
        el('#totals').innerHTML = `<div class="card stat"><div class="ico">◉</div><h2>${total(format.values)}</h2><p>Участников всего</p></div><div class="card stat"><div class="ico">▤</div><h2>${total(workshops.values)}</h2><p>Мастер-классов в периоде</p></div><div class="card stat"><div class="ico">⌂</div><h2>${city.labels.length}</h2><p>Городов в топ-10</p></div><div class="card stat"><div class="ico">⟳</div><h2>15 с</h2><p>Интервал обновления</p></div>`;
        el('#chart-container').innerHTML = data.charts.map(c => `<div class="card chart-card"><div class="row" style="justify-content:space-between"><div><h3>${esc(c.title)}</h3><div class="card-sub">${c.dated ? 'С учётом выбранного периода' : 'За всё время'}</div></div><span class="pill">${esc(c.kind)}</span></div><canvas id="chart-${esc(c.key)}"></canvas><div class="chart-footer"><span>Источник: PostgreSQL · агрегированный запрос</span><div class="row"><button class="button" data-png="${esc(c.key)}">PNG</button><button class="button" data-pdf="${esc(c.key)}">PDF</button></div></div></div>`).join('');
        data.charts.forEach(c => { const canvas = document.getElementById('chart-' + c.key); renderChart(canvas, c); });
        document.querySelectorAll('[data-png],[data-pdf]').forEach(b => b.onclick = async () => { const key = b.dataset.png || b.dataset.pdf; const type = b.dataset.png ? 'png' : 'pdf'; const c = document.getElementById('chart-' + key); try {
            await api('ExportChart', key, c.toDataURL('image/png'), type);
            toast('График экспортирован');
        }
        catch (e) {
            toast(errView(e));
        } });
        const time = new Date(data.updated).toLocaleTimeString('ru-RU');
        el('#updated-note').innerHTML = `Обновлено: ${esc(time)}. Фильтр применяется только к мероприятиям (event_date). У участников отсутствует дата регистрации, их статистика показана за весь период. Автоматическое обновление каждые 15 секунд.`;
    }
    catch (e) {
        if (!silent)
            el('#chart-container').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    }
}
function settings() { el('#work').innerHTML = header('Настройка', 'Персонализация интерфейса рабочего места', 'РАЗНОЕ') + `<div class="card card-pad about"><div class="form-item"><label>Размер шрифта (пункты)</label><input class="field" id="font-size" type="number" min="12" max="20" value="${size}"></div><button class="button primary" id="save-settings">Применить</button><p class="footer-note">Настройки хранятся локально в браузерной среде интерфейса и не изменяют данные PostgreSQL.</p></div>`; el('#save-settings').onclick = () => { size = Math.max(12, Math.min(20, Number(input('#font-size').value) || 14)); localStorage.setItem('career-font', String(size)); document.documentElement.style.fontSize = size + 'px'; toast('Настройки сохранены'); }; }
function password() { el('#work').innerHTML = header('Сменить пароль', 'Изменение пароля текущей учётной записи PostgreSQL', 'РАЗНОЕ') + `<div class="card card-pad about"><form id="pass-form"><div class="form-item"><label>Старый пароль</label><input class="field" type="password" id="old-password" required></div><div class="form-item"><label>Новый пароль (не менее 10 символов)</label><input class="field" type="password" id="new-password" minlength="10" required></div><div class="form-item"><label>Повтор нового пароля</label><input class="field" type="password" id="repeat-password" required></div><div id="pass-error"></div><button class="button primary" type="submit">Изменить пароль</button></form></div>`; el('#pass-form').addEventListener('submit', async (e) => { e.preventDefault(); const next = input('#new-password').value; if (next !== input('#repeat-password').value) {
    el('#pass-error').innerHTML = `<div class="err">Новые пароли не совпадают</div>`;
    return;
} try {
    await api('ChangePassword', input('#old-password').value, next);
    toast('Пароль изменён');
    navigate({ kind: 'home' });
}
catch (e) {
    el('#pass-error').innerHTML = `<div class="err">${esc(errView(e))}</div>`;
} }); }
function help() { el('#work').innerHTML = header('Руководство пользователя', 'Краткие инструкции по основным сценариям', 'СПРАВКА') + `<div class="card card-pad help-content"><h3>1. Вход в систему</h3><p>Введите параметры подключения, имя пользователя PostgreSQL и пароль. Меню формируется согласно выданной роли.</p><h3>2. Работа с таблицами</h3><p>Выберите раздел «Таблицы» или «Справочники». Доступны поиск, сортировка, создание, редактирование и удаление записей — в пределах привилегий роли. Связанные значения выбираются из справочников.</p><h3>3. Документы</h3><p>В разделе «Документы» предусмотрены пять SQL-шаблонов, просмотр результатов и экспорт CSV. В конструкторе можно выполнять одиночные запросы SELECT в транзакции только для чтения.</p><h3>4. Аналитика</h3><p>Для руководителя доступно шесть графиков с фильтром по датам мероприятия, автообновлением каждые 15 секунд и экспортом в PNG/PDF.</p><h3>5. Пароль и выход</h3><p>В «Разное» можно поменять пароль PostgreSQL с проверкой прежнего, после чего выйти из текущего профиля.</p><p class="notice">Расширенные инструкции, описание ошибок и скриншоты доступны в приложении А к отчёту ЛР №7.</p></div>`; }
function about() { el('#work').innerHTML = header('О программе', 'Визитная карточка программного продукта', 'СПРАВКА') + `<div class="card card-pad about"><div class="brand-icon">CE</div><h2>CareerEvent</h2><p>Версия 1.0 · 2026</p><p>Информационная система профориентационного мероприятия для НГТУ, вариант 31.</p><p><b>Технологии:</b> Go, cgo, динамические библиотеки, TypeScript, Wails, PostgreSQL, HTML Canvas.</p><p><b>Модули:</b> tables, references, documents, analytics.</p><p><b>Разработка:</b> учебная работа по дисциплине «Базы данных».</p></div>`; }
async function logout() { await api('Logout'); user = null; screen = { kind: 'home' }; renderLogin(); }
document.documentElement.style.fontSize = size + 'px';
renderLogin();
