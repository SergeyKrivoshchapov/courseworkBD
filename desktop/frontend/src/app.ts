import {
  api,
  type LoginInfo,
  type Menu,
  type Row,
  type Meta,
  type Result,
  type Chart,
  type Dashboard,
  type TableQuery,
} from "./bridge.js";
import { chartAxes, chartLabel, renderChart } from "./charts.js";
import { bindTableQuery } from "./table-query.js";
const root = document.getElementById("app")!;
const roleNames: Record<string, string> = {
  manager: "Руководитель мероприятия",
  coordinator: "Координатор мастер-классов",
  registrar: "Регистратор участников",
  volunteer: "Волонтёр",
  teacher: "Преподаватель",
  reader: "Наблюдатель",
  administrator: "Администратор",
};
const fieldNames: Record<string, string> = {
  id: "ID",
  name: "Название",
  last_name: "Фамилия",
  first_name: "Имя",
  middle_name: "Отчество",
  school_grade: "Класс",
  email: "E-mail",
  phone: "Телефон",
  participation_format: "Формат участия",
  consent_url: "Ссылка на скан согласия",
  dictation_score: "Балл диктанта",
  prize_name: "Приз",
  certificate_type: "Сертификат",
  educational_institution_id: "Учебное заведение",
  city_id: "Город",
  event_date: "Дата проведения",
  event_format: "Формат",
  target_age: "Возраст",
  max_participants: "Вместимость",
  stream_url: "Ссылка на трансляцию",
  description: "Описание",
  priority: "Приоритет",
  master_class_id: "Мастер-класс",
  participant_id: "Участник",
  teacher_id: "Преподаватель",
  volunteer_id: "Волонтёр",
  classroom_id: "Аудитория",
  room_number: "Аудитория",
  workplace_id: "Место работы",
  position_id: "Должность",
  structural_unit_id: "Подразделение",
  faculty_id: "Факультет",
  specialty_id: "Специальность",
  study_group_id: "Учебная группа",
  academic_degree_id: "Учёная степень",
  organization_type: "Тип организации",
  organization_name: "Организация",
  academic_title: "Учёное звание",
  course_number: "Курс",
};
let user: LoginInfo | null = null;
let screen: { kind: string; item?: Menu } = { kind: "home" };
let meta: Meta | null = null;
let result: Result = { columns: [], rows: [], total: 0 };
const tableQueries = new Map<string, TableQuery>();
let query: TableQuery = { search: "", filters: [], sort: [] };
let displayedQuery: TableQuery | null = null;
const tableBatchSize = 100;
let timer: number | undefined;
let stopObservingCharts: (() => void) | undefined;
let size = Math.max(
  12,
  Math.min(20, Number(localStorage.getItem("career-font")) || 14),
);
function esc(s: unknown) {
  return String(s ?? "–")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
const el = (selector: string) => document.querySelector<HTMLElement>(selector);
const input = (selector: string) =>
  document.querySelector<HTMLInputElement>(selector);
function toast(message: string) {
  document.querySelector(".toast")?.remove();
  const div = document.createElement("div");
  div.className = "toast";
  div.textContent = message;
  document.body.append(div);
  setTimeout(() => div.remove(), 4500);
}
function errView(e: unknown) {
  let msg = e instanceof Error ? e.message : String(e);
  return msg.replace(/^(error: )/i, "");
}
function loading(message = "Загрузка данных...") {
  const p = el("#work");
  if (p) p.innerHTML = `<div class="card card-pad">${esc(message)}</div>`;
}
function layout() {
  if (!user) return renderLogin();
  const menu = user.menu.filter((m) => m.read);
  const roots = menu.filter(
    (m) => m.parent === 0 || !menu.some((p) => p.id === m.parent),
  );
  const navButton = (caption: string, action: string, active: boolean) =>
    `<button class="nav-btn ${active ? "active" : ""}" ${action}>${esc(caption)}</button>`;
  let nav = "";
  for (const top of roots) {
    const children = menu.filter((m) => m.parent === top.id && m.handler !== "logout");
    if (!children.length && !top.handler) continue;
    if ([1, 2, 3, 4, 5].includes(top.id)) {
      const active = screen.item?.parent === top.id;
      nav += `<details class="nav-dropdown">
        <summary class="nav-btn ${active ? "active" : ""}">${esc(top.caption)} <span aria-hidden="true">▾</span></summary>
        <div class="nav-options">${children.map((item) => navButton(item.caption, `data-id="${item.id}"`, screen.item?.id === item.id)).join("")}</div>
      </details>`;
    } else if (top.handler) {
      nav += navButton(
        top.caption,
        `data-id="${top.id}"`,
        screen.kind === top.handler,
      );
    }
  }
  const accountRole = roleNames[user.role] || user.role;
  root.innerHTML = `<div class="app-layout">
    <header class="app-header">
      <div class="brand"><img class="brand-icon" src="./logo.png" alt=""><span class="brand-text">Профориентационные мероприятия</span></div>
      <nav class="main-nav" aria-label="Главное меню">${nav}</nav>
      <div class="header-account" title="${esc(user.username)} · ${esc(accountRole)}">
        <button type="button" class="nav-btn" id="header-logout">Выход</button>
        <span class="account-initials" aria-hidden="true">${esc(user.username.slice(0, 2).toUpperCase())}</span>
        <span class="account-label"><b>${esc(user.username)}</b><small>${esc(accountRole)}</small></span>
      </div>
    </header>
    <main class="main">
      <div class="page fade" id="work"></div>
    </main>
  </div>`;
  root.querySelector<HTMLButtonElement>("#header-logout")!.onclick = () => navigate({ kind: "logout" });
  const dropdowns = Array.from(
    root.querySelectorAll<HTMLDetailsElement>(".nav-dropdown"),
  );
  const app = root.querySelector(".app-layout")!;
  for (const dropdown of dropdowns) {
    dropdown.addEventListener("toggle", () => {
      if (dropdown.open)
        dropdowns
          .filter((other) => other !== dropdown)
          .forEach((other) => (other.open = false));
    });
    dropdown.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !dropdown.open) return;
      dropdown.open = false;
      dropdown.querySelector("summary")?.focus();
    });
  }
  app.addEventListener("click", (event) => {
    for (const dropdown of dropdowns) {
      if (!dropdown.contains(event.target as Node)) dropdown.open = false;
    }
  });
  document.querySelectorAll<HTMLButtonElement>("[data-id]").forEach(
    (b) =>
      (b.onclick = () => {
        const m = menu.find((x) => x.id === Number(b.dataset.id));
        if (m)
          navigate({
            kind: m.handler === "analytics" ? "analytics" : m.handler || "home",
            item: m,
          });
      }),
  );
  renderScreen();
}
function renderLogin() {
  root.innerHTML = `<main class="login"><form class="auth-form" id="login-form" novalidate>
 <div class="login-brand"><img class="brand-icon" src="./logo.png" alt=""><span>Профориентационные мероприятия<small>НГТУ</small></span></div>
 <h1>Вход в систему</h1>
 <div class="form-item"><label for="username">Логин</label><input class="field" id="username" autocomplete="username" required></div>
 <div class="form-item"><label for="password">Пароль</label><input class="field" type="password" id="password" autocomplete="current-password" required></div>
 <div id="auth-error" role="status"></div>
 <button class="button primary login-button" type="submit">Войти</button>
 <button class="button login-button" id="open-registration" type="button">Зарегистрироваться</button>
 </form></main>`;
  const form = root.querySelector<HTMLFormElement>("#login-form")!;
  const register = form.querySelector<HTMLButtonElement>("#open-registration")!;
  register.onclick = showRegistration;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const b = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
    b.disabled = register.disabled = true;
    const username = input("#username")!.value.trim(),
      password = input("#password")!.value;
    try {
      user = await api<LoginInfo>("Login", username, password);
      const first = user.menu.find((item) => item.read && item.handler === "table");
      if (first) navigate({ kind: "table", item: first });
      else navigate({ kind: "help" });
    } catch (e) {
      form.querySelector("#auth-error")!.innerHTML =
        `<div class="err">${esc(errView(e))}</div>`;
    } finally {
      b.disabled = register.disabled = false;
    }
  });
}
function showRegistration() {
  const [loginSeed] = crypto.getRandomValues(new Uint32Array(1));
  const dialog = document.createElement("dialog");
  dialog.className = "record-window registration-window";
  dialog.setAttribute("aria-labelledby", "registration-title");
  dialog.innerHTML = `<div class="modal-head"><h2 id="registration-title">Регистрация</h2><button class="close" type="button" aria-label="Закрыть">×</button></div>
  <form class="auth-form">
    <div class="form-item"><label for="register-username">Логин</label><input class="field" id="register-username" value="user_${loginSeed.toString(16)}" autocomplete="username" minlength="3" maxlength="31" pattern="[a-z][a-z0-9_]{2,30}" required></div>
    <div class="form-item"><label for="register-password">Пароль</label><input class="field" type="password" id="register-password" autocomplete="new-password" minlength="10" maxlength="128" required></div>
    <label class="row"><input type="checkbox" id="show-registration-password"> Показать пароль</label>
    <div class="form-item"><label for="registration-role">Роль</label><select class="field" id="registration-role">${Object.entries(roleNames).map(([role, caption]) => `<option value="${esc(role)}" ${role === "volunteer" ? "selected" : ""}>${esc(caption)}</option>`).join("")}</select></div>
    <div>
      <p class="muted" id="approval-hint"></p>
      <div class="form-item"><label for="approver">Подтверждающий сотрудник</label><input class="field" id="approver" value="manager_user" autocomplete="off" required></div>
      <div class="form-item"><label for="approval-password">Пароль подтверждающего сотрудника</label><input class="field" type="password" id="approval-password" autocomplete="off" required></div>
    </div>
    <div class="form-error" role="status"></div>
    <div class="modal-actions"><button class="button" type="button" id="cancel-registration">Отмена</button><button class="button primary" type="submit">Зарегистрироваться</button></div>
  </form>`;
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  const form = dialog.querySelector<HTMLFormElement>("form")!;
  const login = dialog.querySelector<HTMLInputElement>("#register-username")!;
  const password = dialog.querySelector<HTMLInputElement>("#register-password")!;
  const role = dialog.querySelector<HTMLSelectElement>("#registration-role")!;
  const approver = dialog.querySelector<HTMLInputElement>("#approver")!;
  const approvalPassword = dialog.querySelector<HTMLInputElement>("#approval-password")!;
  const hint = dialog.querySelector("#approval-hint")!;
  const status = dialog.querySelector(".form-error")!;
  const submit = dialog.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const cancel = dialog.querySelector<HTMLButtonElement>("#cancel-registration")!;
  const close = dialog.querySelector<HTMLButtonElement>(".close")!;
  const showPassword = dialog.querySelector<HTMLInputElement>("#show-registration-password")!;
  const controls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"));
  const hide = () => dialog.close();
  close.onclick = cancel.onclick = hide;
  dialog.addEventListener("cancel", (event) => {
    if (form.dataset.busy) event.preventDefault();
  });
  showPassword.onchange = () => {
    password.type = showPassword.checked ? "text" : "password";
  };
  const updateApprover = () => {
    approvalPassword.value = "";
    const administrator = role.value === "manager" || role.value === "administrator";
    approver.value = administrator ? "admin_user" : "manager_user";
    hint.textContent = administrator ? "Эту роль подтверждает администратор." : "Роль подтверждает руководитель или администратор.";
    status.textContent = "";
  };
  role.onchange = updateApprover;
  updateApprover();
  function showError(message: string) {
    status.innerHTML = `<div class="err">${esc(message)}</div>`;
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (form.dataset.busy || submit.hidden) return;
    const username = login.value.trim();
    if (username.startsWith("pg_")) {
      showError("Логин не должен начинаться с pg_.");
      return;
    }
    if (!/\p{L}/u.test(password.value) || !/\p{Nd}/u.test(password.value)) {
      showError("В пароле должны быть хотя бы одна буква и одна цифра.");
      return;
    }
    form.dataset.busy = "true";
    submit.disabled = cancel.disabled = close.disabled = true;
    controls.forEach((field) => { field.disabled = true; });
    status.textContent = "Создание учётной записи…";
    try {
      await api("Register", username, password.value, role.value,
        approver.value.trim(), approvalPassword.value);
      status.textContent = `Учётная запись «${username}» создана.`;
      status.classList.add("registration-success");
      input("#username")!.value = username;
      input("#password")!.value = "";
      submit.hidden = true;
      showPassword.disabled = false;
      cancel.textContent = "Перейти ко входу";
    } catch (error) {
      showError(errView(error));
      controls.forEach((field) => { field.disabled = false; });
    } finally {
      approvalPassword.value = "";
      delete form.dataset.busy;
      submit.disabled = cancel.disabled = close.disabled = false;
      if (submit.hidden) cancel.focus();
    }
  };
  dialog.showModal();
}
function navigate(to: { kind: string; item?: Menu }) {
  stopObservingCharts?.();
  stopObservingCharts = undefined;
  if (timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
  }
  screen = to;
  query = (to.item && tableQueries.get(to.item.entity)) || {
    search: "",
    filters: [],
    sort: [],
  };
  displayedQuery = null;
  meta = null;
  result = { columns: [], rows: [], total: 0 };
  layout();
}
function header(title: string) {
  return `<h1>${esc(title)}</h1>`;
}
function renderScreen() {
  if (screen.kind === "assignment") assignment();
  else if (screen.kind === "table") void tableScreen();
  else if (screen.kind === "report" || screen.kind === "query")
    void docScreen();
  else if (screen.kind === "analytics") void analyticsScreen();
  else if (screen.kind === "settings") settings();
  else if (screen.kind === "password") password();
  else if (screen.kind === "help") help();
  else if (screen.kind === "about") about();
  else if (screen.kind === "logout") void logout();
  else help();
}
async function tableScreen() {
  const m = screen.item!,
    work = el("#work")!;
  loading();
  try {
    const received = await api<Meta>("Meta", m.entity);
    if (!work.isConnected) return;
    meta = received;
    mountTable(work, m, received);
    await refreshTable();
  } catch (e) {
    if (work.isConnected)
      work.innerHTML =
        header(m.caption) + `<div class="err">${esc(errView(e))}</div>`;
  }
}
const displayValues: Record<string, string> = {
  offline: "Очно",
  online: "Онлайн",
  participant: "Участник",
  winner: "Победитель",
  prize_winner: "Призёр",
};
const enumColumns = new Set([
  "event_format",
  "participation_format",
  "certificate_type",
]);
function lookup(column: string, v: unknown) {
  const choice = meta?.options[column]?.find((o) => o.value === String(v));
  if (choice) return choice.label;
  return (
    (enumColumns.has(column) ? displayValues[String(v)] : null) ||
    String(v ?? "–")
  );
}
function renderRows(columns: string[], rows: Row[], offset = 0, selectable = false) {
  return rows.map((row, i) => `<tr${selectable ? ` data-row="${offset + i}" tabindex="0"` : ""}>${columns.map((column) => {
    const value = esc(lookup(column, row[column]));
    return `<td title="${value}">${value}</td>`;
  }).join("")}</tr>`).join("");
}

function renderDataTable(r: Result, tableMeta?: Meta) {
  if (!r.columns.length)
    return '<div class="card card-pad">В результате нет доступных столбцов.</div>';
  const selectable = Boolean(tableMeta?.canUpdate || tableMeta?.canDelete);
  const order = displayedQuery?.sort ?? [];
  return `<div class="card"><div class="table-wrap" tabindex="0" role="region" aria-label="Таблица записей"><table class="data"><thead><tr>
 ${r.columns.map((c) => `<th>${tableMeta ? `<button class="action" data-sort="${esc(c)}">${esc(fieldNames[c] || c)} ${sortIndicator(c, order)}</button>` : esc(fieldNames[c] || c)}</th>`).join("")}</tr></thead><tbody>
 ${renderRows(r.columns, r.rows, 0, selectable) || `<tr><td colspan="${r.columns.length}">Записей не найдено</td></tr>`}
 </tbody></table></div>
 ${tableMeta ? `<div class="table-footer"><p data-record-count>Записей: ${r.total}</p><div class="row table-actions">
 ${tableMeta.canCreate ? '<button class="button primary" data-new>Добавить</button>' : ""}
 ${tableMeta.canDelete ? '<button class="button danger" data-delete disabled>Удалить</button>' : ""}
 ${tableMeta.canUpdate ? '<button class="button" data-edit disabled>Изменить</button>' : ""}
 </div><p class="muted" data-scroll-status role="status"></p></div>` : ""}</div>`;
}
function sortIndicator(column: string, order: TableQuery["sort"]) {
  const index = order.findIndex((item) => item.column === column);
  if (index < 0) return "↕";
  const arrow = order[index].descending ? "↓" : "↑";
  return order.length > 1 ? `${arrow}${index + 1}` : arrow;
}

const exportFormats = ["csv"] as const;
function exportButtons(disabled = false) {
  return exportFormats
    .map(
      (format) =>
        `<button type="button" class="button" data-export="${format}" aria-label="Экспорт ${format.toUpperCase()}" ${disabled ? "disabled" : ""}>↓ ${format.toUpperCase()}</button>`,
    )
    .join("");
}
function exportControls(container: ParentNode) {
  return Array.from(
    container.querySelectorAll<HTMLButtonElement>("[data-export]"),
  );
}
async function saveExport(
  button: HTMLButtonElement,
  method: string,
  ...args: unknown[]
) {
  try {
    if (await api<boolean>(method, ...args))
      toast(`${button.dataset.export!.toUpperCase()} сохранён`);
  } catch (e) {
    toast(errView(e));
  }
}

function mountTable(work: HTMLElement, item: Menu, tableMeta: Meta) {
  work.innerHTML =
    header(item.caption) +
    `
    <div class="toolbar">
      <form class="row" id="search-form">
        <input class="field search" id="search" aria-label="Поиск по всем столбцам"
          placeholder="Поиск по всем столбцам" value="${esc(query.search)}">
        <button class="button">Найти</button>
      </form>
      <div class="row">${exportButtons(true)}</div>
    </div>
    <details class="card query-panel">
      <summary>Фильтры и сортировка <span class="muted" id="query-summary"></span></summary>
      <form></form>
    </details>
    <p id="table-status" role="status" class="muted"></p>
    <div id="table-data"></div>`;
  const update = (next: TableQuery) => {
    query = next;
    tableQueries.set(item.entity, next);
    void refreshTable();
  };
  const panel = work.querySelector<HTMLDetailsElement>(".query-panel")!;
  const bind = () =>
    bindTableQuery(
      panel,
      tableMeta,
      query,
      fieldNames,
      esc,
      (filters, sort) => update({ ...query, filters, sort }),
    );
  bind();
  work.querySelector<HTMLFormElement>("#search-form")!.onsubmit = (event) => {
    event.preventDefault();
    update({ ...query, search: input("#search")!.value.trim() });
  };
  for (const button of exportControls(work)) {
    button.addEventListener("click", () => {
      if (displayedQuery)
        void saveExport(
          button,
          "ExportTable",
          item.entity,
          displayedQuery,
          button.dataset.export,
        );
    });
  }
  const data = work.querySelector<HTMLElement>("#table-data")!;
  const selectRow = (row: HTMLElement) => {
    data.querySelector("[data-row][aria-current]")?.removeAttribute("aria-current");
    row.setAttribute("aria-current", "true");
    data.querySelectorAll<HTMLButtonElement>("[data-edit],[data-delete]")
      .forEach((button) => (button.disabled = false));
  };
  data.addEventListener("keydown", (event) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-row]");
    if (row && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      selectRow(row);
    }
  });
  data.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const row = target.closest<HTMLElement>("[data-row]");
    if (row) {
      selectRow(row);
      return;
    }
    const button = target.closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    const column = button.dataset.sort;
    if (column) {
      const current = displayedQuery?.sort[0];
      update({
        ...query,
        sort: [{ column, descending: current?.column === column && !current.descending }],
      });
      bind();
      return;
    }
    if (button.hasAttribute("data-new")) {
      editDialog(null, true);
      return;
    }
    const selected = data.querySelector<HTMLElement>("[data-row][aria-current]");
    if (!selected) return;
    const record = result.rows[Number(selected.dataset.row)];
    if (button.hasAttribute("data-edit")) editDialog(record, false);
    if (button.hasAttribute("data-delete")) void deleteRecord(item, tableMeta, record, data);
  });
}

function recordKey(tableMeta: Meta, row: Row | null): Row {
  return row ? Object.fromEntries(
    tableMeta.columns.filter((column) => column.primary).map((column) => [column.name, row[column.name]]),
  ) : {};
}

async function deleteRecord(item: Menu, tableMeta: Meta, row: Row, data: HTMLElement) {
  data.inert = true;
  try {
    if (!(await confirmAction("Удалить запись?", "Удалить"))) return;
    await api<void>("Write", item.entity, "delete", {}, recordKey(tableMeta, row));
    toast("Запись удалена");
    if (data.isConnected) await refreshTable();
  } catch (e) {
    toast(errView(e));
  } finally {
    data.inert = false;
  }
}

let tableRequest = 0;
async function refreshTable() {
  const item = screen.item!,
    work = el("#work")!,
    request = ++tableRequest;
  const status = work.querySelector<HTMLElement>("#table-status")!;
  const summary = work.querySelector<HTMLElement>("#query-summary")!;
  const output = work.querySelector<HTMLElement>("#table-data")!;
  const exports = exportControls(work);
  const requestedQuery = query;
  status.textContent = "Загрузка…";
  output.inert = true;
  exports.forEach((button) => (button.disabled = true));
  try {
    const data = await api<Result>(
      "ReadTable",
      item.entity,
      requestedQuery,
      tableBatchSize,
      0,
    );
    if (!work.isConnected || request !== tableRequest) return;
    result = data;
    displayedQuery = requestedQuery;
    output.innerHTML = renderDataTable(data, meta ?? undefined);
    const wrap = output.querySelector<HTMLElement>(".table-wrap");
    const tableMeta = meta;
    if (wrap && tableMeta && data.rows.length < data.total) {
      const scrollStatus = output.querySelector<HTMLElement>("[data-scroll-status]")!;
      const body = wrap.querySelector("tbody")!;
      const count = output.querySelector<HTMLElement>("[data-record-count]")!;
      const selectable = tableMeta.canUpdate || tableMeta.canDelete;
      let loadingMore = false;
      wrap.addEventListener("scroll", async () => {
        if (loadingMore || output.inert || request !== tableRequest ||
            result.rows.length >= result.total ||
            wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight > 120) return;
        loadingMore = true;
        scrollStatus.textContent = "Загрузка записей…";
        try {
          const next = await api<Result>("ReadTable", item.entity, requestedQuery, tableBatchSize, result.rows.length);
          if (!wrap.isConnected || request !== tableRequest) return;
          const offset = result.rows.length;
          body.insertAdjacentHTML("beforeend", renderRows(result.columns, next.rows, offset, selectable));
          result.rows.push(...next.rows);
          result.total = Math.max(result.rows.length, next.rows.length ? next.total : offset);
          count.textContent = `Записей: ${result.total}`;
          scrollStatus.textContent = "";
        } catch (e) {
          if (wrap.isConnected) scrollStatus.textContent = errView(e);
        } finally {
          loadingMore = false;
        }
      });
    }
    const counts = [requestedQuery.filters.length, requestedQuery.sort.length];
    summary.textContent = counts.some(Boolean)
      ? `· условий: ${counts[0]}, столбцов сортировки: ${counts[1]}`
      : "";
    status.textContent = "";
  } catch (e) {
    if (work.isConnected && request === tableRequest)
      status.textContent = errView(e);
  } finally {
    if (work.isConnected && request === tableRequest) {
      output.inert = false;
      exports.forEach((button) => (button.disabled = !displayedQuery));
    }
  }
}
async function assignment() {
  const work = el("#work")!;
  work.innerHTML =
    header("Распределение участников") +
    '<div class="card card-pad"><button class="button primary" id="assign">Пересчитать назначения</button><div id="assignment-state" role="status"></div></div><div id="assignment-results" class="spaced"></div>';
  const results = work.querySelector("#assignment-results")!;
  const status = work.querySelector("#assignment-state")!;
  const button = work.querySelector<HTMLButtonElement>("#assign")!;
  const load = async () => {
    const data = await api<Result>("RunReport", "assignments");
    results.innerHTML = renderDataTable(data);
  };
  button.onclick = async () => {
    if (
      !(await confirmAction(
        "Пересчитать назначения?",
        "Пересчитать",
        "Расчёт заменит текущее распределение.",
      ))
    )
      return;
    button.disabled = true;
    try {
      const summary = await api<{
        assigned: number;
        unassigned: number;
        rankSum: number;
      }>("Assign");
      status.textContent = `Распределено: ${summary.assigned}. Без назначения: ${summary.unassigned}. Сумма приоритетов: ${summary.rankSum}.`;
      await load();
    } catch (e) {
      status.textContent = errView(e);
    } finally {
      button.disabled = false;
    }
  };
  try {
    await load();
  } catch (e) {
    status.textContent = errView(e);
  }
}
const newRecordNames: Record<string, string> = {
  city: "Новый город",
  educational_institution: "Новое учебное заведение",
  position: "Новая должность",
  structural_unit: "Новое подразделение",
  specialty: "Новая специальность",
  faculty: "Новый факультет",
  master_class: "Новый мастер-класс",
};

function recordDefaults(entity: string): Row {
  const number = crypto.getRandomValues(new Uint32Array(1))[0] % 10_000_000;
  const suffix = String(number).padStart(7, "0");
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return {
    name: entity === "study_group" ? `Т-${suffix}` : `${newRecordNames[entity] ?? "Новая запись"} ${suffix}`,
    organization_type: "ВУЗ",
    organization_name: `Новая организация ${suffix}`,
    room_number: 9000 + number % 1000,
    last_name: "Иванов",
    first_name: "Иван",
    middle_name: "Иванович",
    school_grade: "11",
    email: `participant-${suffix}@example.invalid`,
    phone: `+7000${suffix}`,
    participation_format: "offline",
    consent_url: "https://example.invalid/consent.pdf",
    dictation_score: 0,
    prize_name: "Без приза",
    certificate_type: "participant",
    description: "Описание мастер-класса",
    target_age: 15,
    max_participants: 25,
    event_date: `${now.getFullYear()}-${month}-${day}`,
    event_format: "offline",
    stream_url: "https://example.invalid/stream",
    academic_title: "Преподаватель",
    course_number: 3,
    priority: 3,
  };
}

function confirmAction(title: string, label: string, description?: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "confirm-window";
  dialog.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}<div class="modal-actions"><button class="button" value="cancel" autofocus>Отмена</button><button class="button danger" value="confirm">${esc(label)}</button></div></form>`;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise<boolean>((resolve) =>
    dialog.addEventListener(
      "close",
      () => {
        resolve(dialog.returnValue === "confirm");
        dialog.remove();
      },
      { once: true },
    ),
  );
}
function editDialog(row: Row | null, isNew: boolean) {
  const m = screen.item!,
    tableMeta = meta;
  if (!tableMeta || !(isNew ? tableMeta.canCreate : tableMeta.canUpdate)) return;
  const modal = document.createElement("dialog");
  modal.className = "record-window";
  const cols = tableMeta.columns.filter(
    (c) => !(c.identity || (c.primary && !isNew)),
  );
  const preset: Row = isNew ? recordDefaults(m.entity) : {};
  const fields = cols
    .map((c) => {
      const options = tableMeta.options[c.name];
      const initial = String(preset[c.name] ?? "");
      const val = isNew
        ? options ? options.find((o) => o.value === initial)?.value ?? options[0]?.value ?? "" : initial
        : String(row?.[c.name] ?? "");
      const emptyChoice = options?.length === 0 ? "Нет доступных записей" : c.nullable ? "–" : "Выберите…";
      let control: string;
      const attrs = `class="field" id="record-${esc(c.name)}" name="${esc(c.name)}" ${!c.nullable && !c.default ? "required" : ""}`;
      const maxlength = c.maxLength > 0 ? `maxlength="${c.maxLength}"` : "";
      if (options) {
        control = `<select ${attrs}><option value="">${emptyChoice}</option>${options.map((o) => `<option value="${esc(o.value)}" ${o.value === val ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
      } else if (c.name === "description") {
        control = `<textarea rows="2" ${attrs} ${maxlength}>${esc(val)}</textarea>`;
      } else {
        const decimal = /^(numeric|real|double precision)/.test(c.type);
        const type =
          c.name === "event_date"
            ? "date"
            : c.name === "email"
              ? "email"
              : c.name === "consent_url" || c.name === "stream_url"
                ? "url"
                : /^(smallint|integer|bigint)/.test(c.type) || decimal
                  ? "number"
                  : "text";
        const range = c.name === "priority" ? 'min="1" max="5"'
          : ["target_age", "max_participants", "course_number"].includes(c.name) ? 'min="1"'
          : c.name === "dictation_score" ? 'min="0"' : "";
        control = `<input type="${type}" ${attrs} ${decimal ? 'step="any"' : ""} ${range} ${maxlength} value="${esc(val)}">`;
      }
      return `<div class="form-item"><label for="record-${esc(c.name)}">${esc(fieldNames[c.name] || c.name)}${!c.nullable ? " *" : ""}</label>${control}</div>`;
    })
    .join("");
  modal.innerHTML = `<div class="modal-head"><h2>${isNew ? "Новая запись" : "Редактирование записи"}</h2><button class="close" type="button" aria-label="Закрыть">×</button></div><p class="muted">${esc(m.caption)}</p><form><fieldset class="form-grid">${fields}</fieldset>${m.entity === "participant" && !isNew && tableMeta.canUpdate ? `<div class="row spaced"><button type="button" class="button" id="attach-consent">Прикрепить скан</button><button type="button" class="button" id="save-consent">Сохранить скан</button></div>` : ""}<div class="form-error" role="status"></div><div class="modal-actions"><button type="button" class="button" id="cancel-btn">Отмена</button><button type="submit" class="button primary">${isNew ? "Добавить" : "Сохранить"}</button></div></form>`;
  document.body.append(modal);
  modal.showModal();
  modal.addEventListener("close", () => modal.remove(), { once: true });
  modal
    .querySelectorAll<HTMLButtonElement>(".close,#cancel-btn")
    .forEach((b) => (b.onclick = () => modal.close()));
  const output = modal.querySelector(".form-error")!;
  const form = modal.querySelector("form")!;
  const formatField = form.querySelector<HTMLSelectElement>("#record-event_format");
  const streamField = form.querySelector<HTMLInputElement>("#record-stream_url");
  if (formatField && streamField) {
    const updateStreamRequirement = () => {
      streamField.required = formatField.value === "online";
    };
    formatField.addEventListener("change", updateStreamRequirement);
    updateStreamRequirement();
  }
  const key = recordKey(tableMeta, row);
  const submit = async (action: string, val: Row) => {
    if (form.dataset.busy) return;
    form.dataset.busy = "true";
    try {
      await api<void>("Write", m.entity, action, val, key);
      modal.close();
      toast("Запись сохранена");
      if (screen.item?.id === m.id) await refreshTable();
    } catch (e) {
      output.innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    } finally {
      delete form.dataset.busy;
    }
  };
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const data = new FormData(form),
      val: Row = {};
    cols.forEach((c) => {
      const value = String(data.get(c.name) ?? "").trim();
      if (!(isNew && value === "" && c.default))
        val[c.name] = c.nullable && value === "" ? null : value;
    });
    void submit(isNew ? "create" : "update", val);
  });
  modal
    .querySelectorAll<HTMLButtonElement>("#attach-consent,#save-consent")
    .forEach(
      (b) =>
        (b.onclick = async () => {
          const attach = b.id === "attach-consent";
          try {
            if (
              await api<boolean>(
                attach ? "AttachConsent" : "SaveConsent",
                String(key.id),
              )
            )
              output.textContent = attach ? "Скан прикреплён" : "Скан сохранён";
          } catch (e) {
            output.innerHTML = `<div class="err">${esc(errView(e))}</div>`;
          }
        }),
    );
}
async function docScreen() {
  const work = el("#work")!;
  const reports = user!.menu.filter((item) => item.handler === "report");
  work.innerHTML =
    header("Документы") +
    `<div class="card card-pad"><div class="toolbar"><div class="row"><label for="report-list">Запрос</label><select class="field" id="report-list"><option value="">Свой запрос</option>${reports.map((m) => `<option value="${esc(m.entity)}">${esc(m.caption)}</option>`).join("")}</select></div><button class="button primary" id="report-btn">Выполнить</button></div><label for="query-text">SQL-запрос</label><textarea class="sql-box" id="query-text" rows="10" wrap="off" spellcheck="false" placeholder="Введите запрос SELECT"></textarea><div class="row spaced">${exportButtons(true)}<span class="muted" id="report-status" role="status"></span></div></div><div class="spaced" id="report-results"></div>`;
  const select = work.querySelector<HTMLSelectElement>("#report-list")!;
  const query = work.querySelector<HTMLTextAreaElement>("#query-text")!;
  const status = work.querySelector("#report-status")!;
  const output = work.querySelector("#report-results")!;
  const button = work.querySelector<HTMLButtonElement>("#report-btn")!;
  const downloads = exportControls(work);
  let data: Result | null = null;
  let template = "";
  let templateReady = false;
  const selectTemplate = async () => {
    template = select.value;
    templateReady = false;
    query.value = "";
    query.readOnly = Boolean(template);
    button.disabled = select.disabled = true;
    downloads.forEach((button) => (button.disabled = true));
    data = null;
    output.innerHTML = "";
    try {
      if (template) {
        query.value = await api<string>("ReportSQL", template);
        templateReady = true;
      }
      status.textContent = "";
      return true;
    } catch (e) {
      status.textContent = errView(e);
      return false;
    } finally {
      select.disabled = false;
      button.disabled = Boolean(template) && !templateReady;
    }
  };
  select.onchange = () => void selectTemplate();
  const execute = async () => {
    if (!template && !query.value.trim()) {
      status.textContent = "Введите запрос SELECT.";
      query.focus();
      return;
    }
    button.disabled = select.disabled = true;
    downloads.forEach((button) => (button.disabled = true));
    status.textContent = "Выполняется…";
    output.innerHTML = "";
    data = null;
    try {
      data = template
        ? await api<Result>("RunReport", template)
        : await api<Result>("RunSQL", query.value);
      status.textContent = `Строк: ${data.rows.length}`;
      output.innerHTML = renderDataTable(data);
      downloads.forEach((button) => (button.disabled = !data?.columns.length));
    } catch (e) {
      status.textContent = "Ошибка запроса";
      output.innerHTML = `<div class="err">${esc(errView(e))}</div>`;
    } finally {
      button.disabled = select.disabled = false;
    }
  };
  button.onclick = () => void execute();
  downloads.forEach((button) => {
    button.onclick = () => {
      if (data)
        void saveExport(
          button,
          "ExportSpreadsheet",
          button.dataset.export,
          data.columns,
          data.rows,
        );
    };
  });
  if (screen.kind === "report" && screen.item) {
    select.value = screen.item.entity;
    if (await selectTemplate() && work.isConnected) await execute();
  }
}
let filterFrom = "",
  filterTo = "";
function analyticsScreen() {
  const work = el("#work")!;
  work.innerHTML =
    header("Аналитика мероприятия") +
    `<div class="toolbar"><div class="filters" role="group" aria-label="Период мероприятий"><label for="period-from">Период мероприятий:</label><input type="date" class="field" id="period-from" aria-label="Начало периода" value="${esc(filterFrom)}"><span class="muted">–</span><input type="date" class="field" id="period-to" aria-label="Конец периода" value="${esc(filterTo)}"><button class="button primary" id="filter-btn">Применить</button><button class="button" id="reset-btn">Сбросить</button></div><button class="button" id="refresh-btn">⟳ Обновить</button></div><div id="analytics-error" role="status"></div><div class="cards" id="totals"></div><div id="chart-container" class="charts"><div class="card card-pad">Загрузка аналитики…</div></div><p class="footer-note" id="updated-note"></p>`;
  const grid = work.querySelector("#chart-container")!;
  const totals = work.querySelector("#totals")!;
  const status = work.querySelector("#analytics-error")!;
  const updated = work.querySelector("#updated-note")!;
  const from = input("#period-from")!;
  const to = input("#period-to")!;
  const canvases = new Map<HTMLCanvasElement, Chart>();
  const observer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const canvas = target as HTMLCanvasElement;
      const chart = canvases.get(canvas);
      if (chart && canvas.clientWidth) renderChart(canvas, chart);
    }
  });
  let request = 0;
  let displayed = "";
  let disposed = false;

  const refresh = async () => {
    const current = ++request;
    try {
      const data = await api<Dashboard>("Analytics", filterFrom, filterTo);
      if (disposed || current !== request) return;
      const signature = JSON.stringify([filterFrom, filterTo, data.charts]);
      if (signature !== displayed) {
        renderDashboard(data, grid, totals, canvases, observer);
        displayed = signature;
      }
      status.textContent = "";
      const time = new Date(data.updated).toLocaleTimeString("ru-RU");
      updated.textContent = `Обновлено в ${time}`;
    } catch (e) {
      if (disposed || current !== request) return;
      if (!displayed) grid.textContent = "";
      const message = displayed ? "Показаны последние загруженные данные. " : "";
      status.innerHTML = `<div class="err">${esc(message + errView(e))}</div>`;
    }
  };
  work.querySelector<HTMLButtonElement>("#filter-btn")!.onclick = () => {
    if ((from.value && !from.checkValidity()) || (to.value && !to.checkValidity()) ||
        (from.value && to.value && from.value > to.value)) {
      status.innerHTML = '<div class="err">Укажите корректный период: дата начала должна быть не позже даты окончания.</div>';
      return;
    }
    filterFrom = from.value;
    filterTo = to.value;
    void refresh();
  };
  work.querySelector<HTMLButtonElement>("#reset-btn")!.onclick = () => {
    filterFrom = from.value = "";
    filterTo = to.value = "";
    void refresh();
  };
  work.querySelector<HTMLButtonElement>("#refresh-btn")!.onclick = () => void refresh();
  timer = window.setInterval(() => void refresh(), 15000);
  stopObservingCharts = () => {
    disposed = true;
    observer.disconnect();
  };
  void refresh();
}
function renderDashboard(
  data: Dashboard,
  grid: Element,
  totals: Element,
  canvases: Map<HTMLCanvasElement, Chart>,
  observer: ResizeObserver,
) {
  const format = data.charts.find((c) => c.key === "formats")!;
  const city = data.charts.find((c) => c.key === "cities")!;
  const workshops = data.charts.find((c) => c.key === "schedule")!;
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
  totals.innerHTML =
    `<div class="card stat"><div class="ico">◉</div><h2>${total(format.values)}</h2><p>Участников всего</p></div><div class="card stat"><div class="ico">▤</div><h2>${total(workshops.values)}</h2><p>Мастер-классов в периоде</p></div><div class="card stat"><div class="ico">⌂</div><h2>${city.labels.length}</h2><p>Городов в топ-10</p></div>`;
  const open = new Set(
    Array.from(grid.querySelectorAll<HTMLDetailsElement>("details[open]"), (detail) => detail.dataset.chart),
  );
  observer.disconnect();
  canvases.clear();
  const period = filterFrom || filterTo
    ? `Период: ${filterFrom || "…"} – ${filterTo || "…"}`
    : "За всё время";
  grid.innerHTML = data.charts.map((chart) => {
    const key = esc(chart.key);
    const [category, measure] = chartAxes[chart.key];
    const items = chart.labels.map((label, index) =>
      `<tr><th scope="row">${esc(chartLabel(label))}</th><td>${esc(chart.values[index].toLocaleString("ru-RU"))}</td></tr>`,
    ).join("");
    return `<section class="card chart-card" data-chart-card="${key}"><h3 id="chart-title-${key}">${esc(chart.title)}</h3><div class="card-sub">${esc(chart.dated ? period : "За всё время")}</div><canvas id="chart-${key}" role="img" aria-labelledby="chart-title-${key}"></canvas><div class="chart-footer"><div class="row"><button class="button" data-png="${key}">PNG</button><button class="button" data-pdf="${key}">PDF</button></div></div><details class="chart-details" data-chart="${key}" ${open.has(chart.key) ? "open" : ""}><summary>Данные графика</summary>${items ? `<div class="chart-data"><table><thead><tr><th scope="col">${esc(category)}</th><th scope="col">${esc(measure)}</th></tr></thead><tbody>${items}</tbody></table></div>` : '<p class="muted">Нет данных за выбранный период</p>'}</details></section>`;
  }).join("");
  for (const chart of data.charts) {
    const canvas = document.getElementById("chart-" + chart.key) as HTMLCanvasElement;
    canvases.set(canvas, chart);
    renderChart(canvas, chart);
    observer.observe(canvas);
  }
  grid.querySelectorAll<HTMLButtonElement>("[data-png],[data-pdf]").forEach((button) => {
    button.onclick = async () => {
      const key = button.dataset.png || button.dataset.pdf!;
      const type = button.dataset.png ? "png" : "pdf";
      const canvas = document.getElementById("chart-" + key) as HTMLCanvasElement;
      try {
        if (await api<boolean>("ExportChart", key, canvas.toDataURL("image/png"), type))
          toast("График экспортирован");
      } catch (e) {
        toast(errView(e));
      }
    };
  });
}
function applySettings() {
  document.documentElement.style.fontSize = size + "px";
  document.documentElement.dataset.theme =
    localStorage.getItem("career-theme") === "dark" ? "dark" : "light";
  document.documentElement.dataset.density =
    localStorage.getItem("career-density") === "compact"
      ? "compact"
      : "standard";
}
function settings() {
  el("#work")!.innerHTML =
    header("Настройки") +
    `
 <form class="card card-pad about" id="settings-form">
 <div class="form-item"><label for="font-size">Размер текста</label><input class="field" id="font-size" type="number" min="12" max="20" value="${size}" required></div>
 <div class="form-item"><label for="theme">Тема оформления</label><select class="field" id="theme"><option value="light">Светлая</option><option value="dark">Тёмная</option></select></div>
 <div class="form-item"><label for="density">Плотность строк таблицы</label><select class="field" id="density"><option value="standard">Обычная</option><option value="compact">Компактная</option></select></div>
 <button class="button primary" type="submit">Применить</button></form>`;
  const theme = document.querySelector<HTMLSelectElement>("#theme")!,
    density = document.querySelector<HTMLSelectElement>("#density")!;
  theme.value = document.documentElement.dataset.theme!;
  density.value = document.documentElement.dataset.density!;
  el("#settings-form")!.addEventListener("submit", (e) => {
    e.preventDefault();
    size = Number(input("#font-size")!.value);
    localStorage.setItem("career-font", String(size));
    localStorage.setItem("career-theme", theme.value);
    localStorage.setItem("career-density", density.value);
    applySettings();
    toast("Настройки сохранены");
  });
}
function password() {
  el("#work")!.innerHTML =
    header("Сменить пароль") +
    `<div class="card card-pad about"><form id="pass-form"><div class="form-item"><label>Старый пароль</label><input class="field" type="password" id="old-password" required></div><div class="form-item"><label>Новый пароль (не менее 10 символов)</label><input class="field" type="password" id="new-password" minlength="10" required></div><div class="form-item"><label>Повтор нового пароля</label><input class="field" type="password" id="repeat-password" required></div><div id="pass-error"></div><button class="button primary" type="submit">Изменить пароль</button></form></div>`;
  el("#pass-form")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    const next = input("#new-password")!.value;
    if (next !== input("#repeat-password")!.value) {
      el("#pass-error")!.innerHTML =
        `<div class="err">Новые пароли не совпадают</div>`;
      return;
    }
    try {
      await api<void>("ChangePassword", input("#old-password")!.value, next);
      toast("Пароль изменён");
      navigate({ kind: "home" });
    } catch (e) {
      el("#pass-error")!.innerHTML =
        `<div class="err">${esc(errView(e))}</div>`;
    }
  });
}
function help() {
  const steps: [string, string, string[]][] = [
    [
      "Вход в систему",
      "Введите выданные логин и пароль. При ошибке под полями появится причина.",
      ["01_login"],
    ],
    [
      "Регистрация",
      "Нажмите «Зарегистрироваться», при необходимости измените предложенный логин и введите свой пароль. Выберите роль. Для создания учётной записи требуется подтверждение руководителя или администратора.",
      ["21_registration"],
    ],
    [
      "Список таблиц",
      "Откройте таблицу из меню «Таблицы». Чтобы найти запись, введите часть имени, города или другого значения и нажмите Enter. Щелчок по заголовку переключает сортировку. В панели «Фильтры и сортировка» можно объединить несколько условий и задать порядок столбцов. Прокрутите таблицу вниз, чтобы загрузить следующие записи. CSV выгружает все найденные записи.",
      ["02_tables"],
    ],
    [
      "Фильтры и порядок сортировки",
      "Добавьте условия по столбцам и нажмите «Применить». Для диапазона задайте нижнюю и верхнюю границы отдельными условиями. Столбцы сортировки применяются в порядке сверху вниз.",
      ["14_query_panel"],
    ],
    [
      "Справочники",
      "В меню «Справочники» выберите нужный пункт. Чтобы открыть другой справочник, выберите его в том же меню.",
      ["03_references", "26_references_actions"],
    ],
    [
      "Редактирование",
      "Кнопки «Добавить», «Удалить» и «Изменить» находятся под счётчиком записей. Чтобы изменить или удалить запись, сначала выберите строку. В новой записи поля заполняются начальными значениями. Проверьте и при необходимости замените их. Подтвердите удаление в открывшемся диалоге.",
      ["04_form", "22_form_bottom"],
    ],
    [
      "Документы",
      "Выберите готовый запрос в меню «Документы» или в списке «Запрос». Его текст доступен для чтения. Для ручного ввода выберите «Свой запрос» и введите один SELECT. Допускается WITH, завершающийся SELECT. После выполнения сохраните результат кнопкой CSV.",
      ["05_documents", "23_documents_result"],
    ],
    [
      "Аналитика",
      "Укажите границы периода и нажмите «Применить». Раскройте «Данные графика», чтобы увидеть точные значения. Кнопки PNG и PDF сохраняют выбранный график.",
      ["06_analytics", "24_analytics_middle", "25_analytics_bottom", "19_schedule_detail"],
    ],
    [
      "Подтверждение удаления",
      "Проверьте, что выбрали нужную запись. Кнопка «Отмена» закрывает подтверждение без изменений. Если PostgreSQL запрещает удаление из-за ссылок на запись, приложение сообщит о причине.",
      ["10_delete"],
    ],
    [
      "Настройки и пароль",
      "В меню «Разное» можно изменить размер текста, тему и плотность строк. Для смены пароля введите старый пароль и дважды новый.",
      ["07_settings"],
    ],
    [
      "Смена пароля",
      "Введите действующий пароль и новый пароль дважды. При следующем входе используйте новый пароль.",
      ["12_password"],
    ],
    [
      "Распределение",
      "Откройте «Распределение участников» и подтвердите пересчёт. Участники без совместимых предпочтений или мест останутся без назначения.",
      ["08_assignment"],
    ],
  ];
  el("#work")!.innerHTML =
    header("Руководство пользователя") +
    `<div class="card card-pad help-content"><nav aria-label="Оглавление"><h2>Оглавление</h2><ol>${steps.map(([title], i) => `<li><a href="#help-${i}">${title}</a></li>`).join("")}<li><a href="#help-errors">Ошибки</a></li></ol></nav>${steps.map(([title, body, images], i) => `<section id="help-${i}"><h2>${title}</h2><p>${body}</p>${images.map((image, index) => `<img loading="lazy" src="./manual/${image}.png" alt="${title}${images.length > 1 ? ` (часть ${index + 1})` : ""}">`).join("")}</section>`).join("")}<h2 id="help-errors">Ошибки</h2><p>Если вход недоступен, проверьте логин, пароль и запуск PostgreSQL. Сообщение об ограничении роли означает, что операция недоступна вашей записи. При ошибке связей удалите зависимые записи или выберите другой справочник. Для пустого отчёта уточните фильтр или исходные данные.</p></div>`;
}
function about() {
  el("#work")!.innerHTML =
    header("О программе") +
    `<div class="card card-pad about"><img class="brand-icon" src="./logo.png" alt=""><h2>Профориентационные мероприятия</h2><p>Версия 2.0 · 2026</p><p>Информационная система профориентационного мероприятия для НГТУ, вариант 31.</p><p><b>Технологии:</b> Go, cgo, динамические библиотеки, TypeScript, Wails, PostgreSQL, HTML Canvas.</p><p><b>Модули:</b> tables, references, documents, analytics, utilities.</p></div>`;
}
async function logout() {
  await api<void>("Logout");
  user = null;
  tableQueries.clear();
  screen = { kind: "home" };
  renderLogin();
}
applySettings();
renderLogin();
