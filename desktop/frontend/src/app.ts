import {
  api,
  type LoginInfo,
  type Menu,
  type Row,
  type Meta,
  type Result,
  type Dashboard,
  type TableQuery,
} from "./bridge.js";
import { renderChart } from "./charts.js";
import { bindTableQuery } from "./table-query.js";
const root = document.getElementById("app")!;
const icons: Record<string, string> = {
  home: "⌂",
  table: "▤",
  reference: "▦",
  documents: "▤",
  analytics: "◴",
  settings: "⚙",
  help: "?",
  logout: "↪",
  user: "◉",
};
const roleNames: Record<string, string> = {
  manager: "Руководитель мероприятия",
  coordinator: "Координатор мастер-классов",
  registrar: "Регистратор участников",
  volunteer: "Волонтёр",
  teacher: "Преподаватель",
  reader: "Наблюдатель",
  administrator: "Администратор",
  registered: "Новая учётная запись",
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
let page = 0;
let timer: number | undefined;
let lastDashboard: Dashboard | null = null;
let reportSQL = "SELECT 1 AS проверка";
let size = Math.max(
  12,
  Math.min(20, Number(localStorage.getItem("career-font")) || 14),
);
function esc(s: unknown) {
  return String(s ?? "—")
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
const role = () => user?.role ?? "manager";
const greeting = () =>
  ({
    administrator: "Администрирование мероприятия",
    reader: "Просмотр данных мероприятия",
    registered: "Каталог мастер-классов",
    manager: "Управление мероприятием",
    coordinator: "Организация мастер-классов",
    registrar: "Регистрация участников",
    volunteer: "Рабочее пространство волонтёра",
    teacher: "Рабочее пространство преподавателя",
  })[role()] || "Информационная система";
function icon(name: string) {
  return `<span style="width:19px;display:inline-block;text-align:center;font-size:17px">${icons[name] || "○"}</span>`;
}
function layout() {
  if (!user) return renderLogin();
  const menu = user.menu.filter((m) => m.read);
  const roots = menu.filter(
    (m) => m.parent === 0 || !menu.some((p) => p.id === m.parent),
  );
  const navButton = (caption: string, action: string, active: boolean) =>
    `<button class="nav-btn ${active ? "active" : ""}" ${action}>${esc(caption)}</button>`;
  let nav = navButton("Обзор", 'data-nav="home"', screen.kind === "home");
  for (const top of roots) {
    const children = menu.filter((m) => m.parent === top.id);
    if (!children.length && !top.handler) continue;
    if (top.id === 2) {
      nav += navButton(
        top.caption,
        'data-nav="references"',
        screen.item?.parent === 2,
      );
    } else if (top.id === 3) {
      const query = children.find((c) => c.handler === "query");
      if (query)
        nav += navButton(
          top.caption,
          `data-id="${query.id}"`,
          screen.kind === "query",
        );
    } else if ([1, 4, 5].includes(top.id)) {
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
  root.innerHTML = `<div class="app-layout">
    <header class="app-header">
      <div class="brand"><div class="brand-icon">CE</div><span class="brand-text">CareerEvent</span></div>
      <nav class="main-nav" aria-label="Главное меню">${nav}</nav>
    </header>
    <main class="main">
      <div class="topbar">
        <div class="breadcrumbs">CareerEvent / <b id="crumb">Обзор</b></div>
        <div class="top-right"><span class="account-name">${esc(user.username)}</span><span class="tag">${esc(roleNames[user.role] || user.role)}</span></div>
      </div>
      <div class="page fade" id="${screen.item?.parent === 2 ? "behind-work" : "work"}"></div>
    </main>
  </div>`;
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
  if (screen.item?.parent === 2) {
    const refs = menu.filter((m) => m.parent === 2);
    root.insertAdjacentHTML(
      "beforeend",
      `<dialog class="reference-window" aria-label="Справочники"><header><strong>Справочники</strong><button class="button" id="close-reference">Закрыть</button></header><div class="reference-body"><nav>${refs.map((r) => `<button class="button ${r.id === screen.item?.id ? "primary" : ""}" data-ref="${r.id}">${esc(r.caption)}</button>`).join("")}</nav><section class="page" id="work"></section></div></dialog>`,
    );
    const dialog = root.querySelector<HTMLDialogElement>("dialog")!;
    dialog.showModal();
    const close = () => navigate({ kind: "home" });
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      close();
    });
    el("#close-reference")!.onclick = close;
    dialog.querySelectorAll<HTMLButtonElement>("[data-ref]").forEach(
      (btn) =>
        (btn.onclick = () =>
          navigate({
            kind: "table",
            item: refs.find((r) => r.id === Number(btn.dataset.ref))!,
          })),
    );
  }
  document.querySelectorAll<HTMLButtonElement>("[data-nav]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.nav === "references") {
          navigate({ kind: "table", item: menu.find((m) => m.parent === 2)! });
        } else {
          navigate({ kind: "home" });
        }
      }),
  );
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
function renderLogin(registration = false, notice = "", login = "") {
  root.innerHTML = `<main class="login"><form class="auth-form" id="login-form">
 <div class="login-brand"><div class="brand-icon">CE</div><span>CareerEvent<small>Профориентация НГТУ</small></span></div>
 <h1>${registration ? "Регистрация" : "Вход в систему"}</h1>
 ${registration ? "<p>Логин из 3–31 латинских символов. Пароль от 10 символов, с буквой и цифрой. После регистрации доступен каталог мастер-классов.</p>" : ""}
 <div class="form-item"><label for="username">Логин</label><input class="field" id="username" autocomplete="username" value="${esc(login)}" required></div>
 <div class="form-item"><label for="password">Пароль</label><input class="field" type="password" id="password" autocomplete="${registration ? "new-password" : "current-password"}" required></div>
 <div id="auth-error" role="status">${notice ? `<p class="notice">${esc(notice)}</p>` : ""}</div>
 <button class="button primary login-button" type="submit">${registration ? "Создать учётную запись" : "Войти"}</button>
 <button class="button login-button" type="button" id="switch-auth">${registration ? "Вернуться ко входу" : "Зарегистрироваться"}</button>
 </form></main>`;
  const form = root.querySelector<HTMLFormElement>("#login-form")!;
  const switchButton = root.querySelector<HTMLButtonElement>("#switch-auth")!;
  switchButton.onclick = () =>
    renderLogin(!registration, "", input("#username")!.value.trim());
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const b = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
    b.disabled = switchButton.disabled = true;
    const username = input("#username")!.value.trim(),
      password = input("#password")!.value;
    try {
      if (registration) {
        await api<void>("Register", username, password);
        renderLogin(
          false,
          "Учётная запись создана. Введите пароль для входа.",
          username,
        );
      } else {
        user = await api<LoginInfo>("Login", username, password);
        screen = { kind: "home" };
        layout();
      }
    } catch (e) {
      form.querySelector("#auth-error")!.innerHTML =
        `<div class="err">${esc(errView(e))}</div>`;
    } finally {
      b.disabled = switchButton.disabled = false;
    }
  });
}
function navigate(to: { kind: string; item?: Menu }) {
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
  page = 0;
  meta = null;
  result = { columns: [], rows: [], total: 0 };
  layout();
}
function header(title: string, description: string, kicker: string) {
  el("#crumb")!.textContent = title;
  return `${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ""}<h1>${esc(title)}</h1>${description ? `<p class="lead">${esc(description)}</p>` : ""}`;
}
function renderScreen() {
  if (screen.kind === "home") home();
  else if (screen.kind === "assignment") assignment();
  else if (screen.kind === "table") void tableScreen();
  else if (screen.kind === "report" || screen.kind === "query")
    void docScreen();
  else if (screen.kind === "analytics") void analyticsScreen();
  else if (screen.kind === "settings") settings();
  else if (screen.kind === "password") password();
  else if (screen.kind === "help") help();
  else if (screen.kind === "about") about();
  else if (screen.kind === "logout") void logout();
  else home();
}
function home() {
  const r = user!;
  const tables = r.menu.filter((m) => m.parent === 1 && m.handler === "table");
  const refs = r.menu.filter((m) => m.parent === 2);
  el("#work")!.innerHTML =
    header(
      greeting(),
      "Информационная система профориентационного мероприятия",
      "",
    ) +
    `<h2>Таблицы</h2><div class="workspace-grid">${tables
      .map(
        (m) => `
 <button class="card workspace-tile" data-quick="${m.id}"><span class="tile-icon">${icon("table")}</span><strong>${esc(m.caption)}</strong><span class="muted">${m.update ? "Просмотр и редактирование" : "Просмотр"} →</span></button>
 `,
      )
      .join(
        "",
      )}${refs.length ? `<button class="card workspace-tile" data-quick="${refs[0].id}"><span class="tile-icon">${icon("reference")}</span><strong>Справочники</strong><span class="muted">Доступно: ${refs.length} →</span></button>` : ""}</div>`;
  document.querySelectorAll<HTMLButtonElement>("[data-quick]").forEach(
    (b) =>
      (b.onclick = () => {
        const item = r.menu.find((x) => x.id === Number(b.dataset.quick))!;
        navigate({ kind: "table", item });
      }),
  );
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
        header(m.caption, "Просмотр данных", "") +
        `<div class="err">${esc(errView(e))}</div>`;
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
    String(v ?? "—")
  );
}
function renderDataTable(r: Result, editable = false) {
  if (!r.columns.length)
    return '<div class="card card-pad">В результате нет доступных столбцов.</div>';
  const actions = editable && (meta?.canDelete || meta?.canUpdate);
  const order = displayedQuery?.sort ?? [];
  return `<div class="card"><div class="table-wrap"><table class="data"><thead><tr>
 ${r.columns.map((c) => `<th>${editable ? `<button class="action" data-sort="${esc(c)}">${esc(fieldNames[c] || c)} ${sortIndicator(c, order)}</button>` : esc(fieldNames[c] || c)}</th>`).join("")}
 ${actions ? "<th>Действие</th>" : ""}</tr></thead><tbody>
 ${r.rows.map((row, i) => `<tr>${r.columns.map((c) => `<td title="${esc(lookup(c, row[c]))}">${esc(lookup(c, row[c]))}</td>`).join("")}${actions ? `<td><button class="action" data-edit="${i}">${meta?.canUpdate ? "Изменить" : "Удалить"}</button></td>` : ""}</tr>`).join("")}
 ${r.rows.length ? "" : `<tr><td colspan="${r.columns.length + (actions ? 1 : 0)}">Записей не найдено</td></tr>`}
 </tbody></table></div>
 ${editable ? `<div class="pagination"><span>Записей: ${r.total}. Показано: ${r.rows.length}</span><div class="row"><button class="button" data-prev ${page === 0 ? "disabled" : ""}>Назад</button><span>Стр. ${page + 1}</span><button class="button" data-next ${(page + 1) * 100 >= r.total ? "disabled" : ""}>Вперёд</button></div></div>` : ""}</div>`;
}
function sortIndicator(column: string, order: TableQuery["sort"]) {
  const index = order.findIndex((item) => item.column === column);
  if (index < 0) return "↕";
  const arrow = order[index].descending ? "↓" : "↑";
  return order.length > 1 ? `${arrow}${index + 1}` : arrow;
}

const exportFormats = ["csv", "xlsx"] as const;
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
    header(item.caption, "", "") +
    `
    <div class="toolbar">
      <form class="row" id="search-form">
        <input class="field search" id="search" aria-label="Поиск по всем столбцам"
          placeholder="Поиск по всем столбцам" value="${esc(query.search)}">
        <button class="button">Найти</button>
      </form>
      <div class="row">${exportButtons(true)}${tableMeta.canCreate ? '<button class="button primary" id="new-btn">＋ Добавить запись</button>' : ""}</div>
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
    page = 0;
    void refreshTable();
  };
  const panel = work.querySelector<HTMLDetailsElement>(".query-panel")!;
  const bind = () =>
    bindTableQuery(
      panel,
      tableMeta,
      query,
      fieldNames,
      displayValues,
      esc,
      (filters, sort) => update({ ...query, filters, sort }),
    );
  bind();
  work.querySelector<HTMLFormElement>("#search-form")!.onsubmit = (event) => {
    event.preventDefault();
    update({ ...query, search: input("#search")!.value.trim() });
  };
  work
    .querySelector("#new-btn")
    ?.addEventListener("click", () => editDialog(null, true));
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
  data.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button",
    );
    if (!button || button.disabled) return;
    const column = button.dataset.sort;
    if (column) {
      const current = displayedQuery?.sort[0];
      update({
        ...query,
        sort: [
          {
            column,
            descending: current?.column === column && !current.descending,
          },
        ],
      });
      bind();
    } else if (button.dataset.edit !== undefined) {
      editDialog(result.rows[Number(button.dataset.edit)], false);
    } else if (
      button.hasAttribute("data-prev") ||
      button.hasAttribute("data-next")
    ) {
      page += button.hasAttribute("data-prev") ? -1 : 1;
      void refreshTable();
    }
  });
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
      100,
      page * 100,
    );
    if (!work.isConnected || request !== tableRequest) return;
    const lastPage = Math.max(0, Math.ceil(data.total / 100) - 1);
    if (page > lastPage) {
      page = lastPage;
      await refreshTable();
      return;
    }
    result = data;
    displayedQuery = requestedQuery;
    output.innerHTML = renderDataTable(data, true);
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
    header(
      "Распределение участников",
      "Подбирает каждому участнику один мастер-класс с учётом приоритетов, формата и числа очных мест.",
      "",
    ) +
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
      !(await confirmDelete(
        "Пересчитать назначения?",
        "Расчёт заменит текущее распределение.",
        "Пересчитать",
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
function defaults(name: string): string {
  if (name === "school_grade") return "11";
  if (name === "priority") return "3";
  if (name === "event_format" || name === "participation_format")
    return "offline";
  if (name === "target_age") return "15";
  if (name === "max_participants") return "25";
  if (name === "course_number") return "3";
  if (name === "certificate_type") return "participant";
  if (name === "event_date") return new Date().toISOString().slice(0, 10);
  return "";
}
function confirmDelete(title: string, description: string, label: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "confirm-window";
  dialog.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(description)}</p><div class="modal-actions"><button class="button" value="cancel" autofocus>Отмена</button><button class="button danger" value="confirm">${esc(label)}</button></div></form>`;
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
  if (!tableMeta) return;
  const writable = isNew || tableMeta.canUpdate;
  const modal = document.createElement("dialog");
  modal.className = "record-window";
  const cols = tableMeta.columns.filter(
    (c) => !(c.identity || (c.primary && !isNew)),
  );
  const enums: Record<string, string[]> = {
    event_format: ["offline", "online"],
    participation_format: ["offline", "online"],
    certificate_type: ["participant", "winner", "prize_winner"],
  };
  const fields = cols
    .map((c) => {
      const val = String(row?.[c.name] ?? (isNew ? defaults(c.name) : ""));
      let control: string;
      const options =
        tableMeta.options[c.name] ??
        enums[c.name]?.map((value) => ({ value, label: displayValues[value] }));
      const attrs = `class="field" id="record-${esc(c.name)}" name="${esc(c.name)}" ${!c.nullable && !c.default ? "required" : ""}`;
      if (options) {
        control = `<select ${attrs}><option value="">${c.nullable ? "—" : "Выберите…"}</option>${options.map((o) => `<option value="${esc(o.value)}" ${o.value === val ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
      } else if (c.name === "description" || c.name === "consent_url") {
        control = `<textarea rows="2" ${attrs}>${esc(val)}</textarea>`;
      } else {
        const type =
          c.name === "event_date"
            ? "date"
            : c.name === "email"
              ? "email"
              : c.type.includes("int") || c.type.includes("numeric")
                ? "number"
                : "text";
        control = `<input type="${type}" ${attrs} ${c.type.includes("numeric") ? 'step="0.01"' : ""} value="${esc(val)}">`;
      }
      return `<div class="form-item"><label for="record-${esc(c.name)}">${esc(fieldNames[c.name] || c.name)}${!c.nullable ? " *" : ""}</label>${control}</div>`;
    })
    .join("");
  modal.innerHTML = `<div class="modal-head"><h2>${isNew ? "Новая запись" : writable ? "Редактирование записи" : "Удаление записи"}</h2><button class="close" type="button" aria-label="Закрыть">×</button></div><p class="muted">${esc(m.caption)}</p><form><fieldset class="form-grid" ${writable ? "" : "disabled"}>${fields}</fieldset>${m.entity === "participant" && !isNew && tableMeta.canUpdate ? `<div class="row spaced"><button type="button" class="button" id="attach-consent">Прикрепить скан</button><button type="button" class="button" id="save-consent">Сохранить скан</button></div>` : ""}<div class="form-error" role="status"></div><div class="modal-actions">${!isNew && tableMeta.canDelete ? '<button type="button" class="button danger" id="delete-btn">Удалить</button>' : ""}<button type="button" class="button" id="cancel-btn">Отмена</button>${writable ? `<button type="submit" class="button primary">${isNew ? "Добавить" : "Сохранить"}</button>` : ""}</div></form>`;
  document.body.append(modal);
  modal.showModal();
  modal.addEventListener("close", () => modal.remove(), { once: true });
  modal
    .querySelectorAll<HTMLButtonElement>(".close,#cancel-btn")
    .forEach((b) => (b.onclick = () => modal.close()));
  const output = modal.querySelector(".form-error")!;
  const form = modal.querySelector("form")!;
  const key: Row = {};
  if (row)
    tableMeta.columns
      .filter((c) => c.primary)
      .forEach((c) => {
        key[c.name] = row[c.name];
      });
  const submit = async (action: string, val: Row) => {
    if (form.dataset.busy) return;
    form.dataset.busy = "true";
    try {
      await api<void>("Write", m.entity, action, val, key);
      modal.close();
      toast(action === "delete" ? "Запись удалена" : "Запись сохранена");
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
  modal.querySelector("#delete-btn")?.addEventListener("click", async () => {
    if (
      await confirmDelete(
        "Удалить запись?",
        "Связанные записи обрабатываются по правилам базы данных.",
        "Удалить",
      )
    )
      await submit("delete", {});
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
    header(
      "Документы",
      "Выберите готовый шаблон или составьте SQL-запрос.",
      "",
    ) +
    `<div class="card card-pad"><div class="toolbar"><div class="row"><label for="report-list">Шаблон</label><select class="field" id="report-list"><option value="">Свой запрос</option>${reports.map((m) => `<option value="${esc(m.entity)}">${esc(m.caption)}</option>`).join("")}</select></div><button class="button primary" id="report-btn">Выполнить</button></div><label for="query-text">SQL-запрос</label><textarea class="sql-box" id="query-text" spellcheck="false">${esc(reportSQL)}</textarea><div class="row spaced">${exportButtons(true)}<span class="muted" id="report-status" role="status"></span></div></div><div class="spaced" id="report-results"></div>`;
  const select = work.querySelector<HTMLSelectElement>("#report-list")!;
  const query = work.querySelector<HTMLTextAreaElement>("#query-text")!;
  const status = work.querySelector("#report-status")!;
  const output = work.querySelector("#report-results")!;
  const button = work.querySelector<HTMLButtonElement>("#report-btn")!;
  const downloads = exportControls(work);
  let data: Result | null = null;
  let template = "";
  let templateSQL = "";
  select.onchange = async () => {
    template = select.value;
    button.disabled = select.disabled = true;
    downloads.forEach((button) => (button.disabled = true));
    data = null;
    output.innerHTML = "";
    try {
      templateSQL = template ? await api<string>("ReportSQL", template) : "";
      query.value = templateSQL || reportSQL;
      status.textContent = "";
    } catch (e) {
      status.textContent = errView(e);
    } finally {
      button.disabled = select.disabled = false;
    }
  };
  button.onclick = async () => {
    button.disabled = select.disabled = true;
    downloads.forEach((button) => (button.disabled = true));
    status.textContent = "Выполняется…";
    output.innerHTML = "";
    data = null;
    try {
      data =
        template && query.value === templateSQL
          ? await api<Result>("RunReport", template)
          : await api<Result>("RunSQL", (reportSQL = query.value));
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
}
let filterFrom = "",
  filterTo = "";
async function analyticsScreen() {
  el("#work")!.innerHTML =
    header(
      "Аналитика мероприятия",
      "Динамические показатели и графики по данным PostgreSQL",
      "ДАННЫЕ И АНАЛИТИКА",
    ) +
    `<div class="toolbar"><div class="filters"><label>Период мероприятий:</label><input type="date" class="field" id="period-from" value="${esc(filterFrom)}"><span class="muted">—</span><input type="date" class="field" id="period-to" value="${esc(filterTo)}"><button class="button primary" id="filter-btn">Применить</button><button class="button" id="reset-btn">Сбросить</button></div><button class="button" id="refresh-btn">⟳ Обновить</button></div><div class="cards" id="totals"></div><div id="chart-container" class="charts"><div class="card card-pad">Загрузка аналитики...</div></div><p class="footer-note" id="updated-note">Фильтр по датам применяется к мастер-классам, поскольку у участников в существующей модели нет поля даты регистрации. Остальные показатели отображаются за весь период. Автообновление каждые 15 секунд.</p>`;
  document.getElementById("filter-btn")!.onclick = () => {
    filterFrom = input("#period-from")!.value;
    filterTo = input("#period-to")!.value;
    void updateDashboard();
  };
  document.getElementById("reset-btn")!.onclick = () => {
    filterFrom = "";
    filterTo = "";
    input("#period-from")!.value = "";
    input("#period-to")!.value = "";
    void updateDashboard();
  };
  document.getElementById("refresh-btn")!.onclick = () =>
    void updateDashboard();
  await updateDashboard();
  if (screen.kind === "analytics")
    timer = window.setInterval(() => void updateDashboard(true), 15000);
}
let analyticsRequest = 0;
async function updateDashboard(silent = false) {
  const work = el("#work");
  const request = ++analyticsRequest;
  try {
    lastDashboard = await api<Dashboard>("Analytics", filterFrom, filterTo);
    if (!work?.isConnected || request !== analyticsRequest) return;
    const data = lastDashboard;
    const format = data.charts.find((c) => c.key === "formats")!;
    const city = data.charts.find((c) => c.key === "cities")!;
    const workshops = data.charts.find((c) => c.key === "schedule")!;
    const total = (a: number[]) => a.reduce((s, x) => s + Number(x), 0);
    el("#totals")!.innerHTML =
      `<div class="card stat"><div class="ico">◉</div><h2>${total(format.values)}</h2><p>Участников всего</p></div><div class="card stat"><div class="ico">▤</div><h2>${total(workshops.values)}</h2><p>Мастер-классов в периоде</p></div><div class="card stat"><div class="ico">⌂</div><h2>${city.labels.length}</h2><p>Городов в топ-10</p></div><div class="card stat"><div class="ico">⟳</div><h2>15 с</h2><p>Интервал обновления</p></div>`;
    el("#chart-container")!.innerHTML = data.charts
      .map(
        (c) =>
          `<div class="card chart-card"><div class="row" style="justify-content:space-between"><div><h3>${esc(c.title)}</h3><div class="card-sub">${c.dated ? "С учётом выбранного периода" : "За всё время"}</div></div></div><canvas id="chart-${esc(c.key)}"></canvas><div class="chart-footer"><span>Источник: PostgreSQL · агрегированный запрос</span><div class="row"><button class="button" data-png="${esc(c.key)}">PNG</button><button class="button" data-pdf="${esc(c.key)}">PDF</button></div></div></div>`,
      )
      .join("");
    data.charts.forEach((c) => {
      const canvas = document.getElementById(
        "chart-" + c.key,
      ) as HTMLCanvasElement;
      renderChart(canvas, c);
    });
    document
      .querySelectorAll<HTMLButtonElement>("[data-png],[data-pdf]")
      .forEach(
        (b) =>
          (b.onclick = async () => {
            const key = b.dataset.png || b.dataset.pdf!;
            const type = b.dataset.png ? "png" : "pdf";
            const c = document.getElementById(
              "chart-" + key,
            ) as HTMLCanvasElement;
            try {
              if (
                await api<boolean>(
                  "ExportChart",
                  key,
                  c.toDataURL("image/png"),
                  type,
                )
              )
                toast("График экспортирован");
            } catch (e) {
              toast(errView(e));
            }
          }),
      );
    const time = new Date(data.updated).toLocaleTimeString("ru-RU");
    el("#updated-note")!.innerHTML =
      `Обновлено: ${esc(time)}. Фильтр применяется только к мероприятиям (event_date). У участников отсутствует дата регистрации, их статистика показана за весь период. Автоматическое обновление каждые 15 секунд.`;
  } catch (e) {
    if (!silent && work?.isConnected && request === analyticsRequest)
      work.querySelector("#chart-container")!.innerHTML =
        `<div class="err">${esc(errView(e))}</div>`;
  }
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
    header("Настройки", "Параметры сохраняются на этом компьютере.", "") +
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
    header(
      "Сменить пароль",
      "Изменение пароля текущей учётной записи PostgreSQL",
      "РАЗНОЕ",
    ) +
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
  const steps = [
    [
      "Вход и регистрация",
      "Введите логин и пароль. Чтобы создать учётную запись, нажмите «Зарегистрироваться». Новой записи доступен каталог мастер-классов.",
      "01_login",
    ],
    [
      "Список таблиц",
      "Откройте таблицу с главной страницы или из меню «Таблицы». Чтобы найти запись, введите часть имени, города или другого значения и нажмите Enter. Щелчок по заголовку переключает сортировку. В панели «Фильтры и сортировка» можно объединить несколько условий и задать порядок столбцов. CSV и XLSX выгружают все найденные записи.",
      "02_tables",
    ],
    [
      "Фильтры и порядок сортировки",
      "Добавьте условия по столбцам и нажмите «Применить». Для диапазона задайте нижнюю и верхнюю границы отдельными условиями. Столбцы сортировки применяются в порядке сверху вниз.",
      "14_query_panel",
    ],
    [
      "Справочники",
      "Откройте «Справочники». В диалоге слева выберите нужный справочник. Руководитель может создавать, изменять и удалять записи.",
      "03_references",
    ],
    [
      "Редактирование",
      "Нажмите «Добавить запись» или «Изменить». Заполните обязательные поля и выберите связанные записи в списках. Для удаления подтвердите действие в открывшемся диалоге.",
      "04_form",
    ],
    [
      "Документы",
      "Выберите шаблон или введите один SELECT либо WITH. Нажмите «Выполнить», затем выберите CSV или XLSX. CSV сохраняется в UTF-8 с разделителем «точка с запятой».",
      "05_documents",
    ],
    [
      "Аналитика",
      "Укажите границы периода и нажмите «Применить». Сохраните видимый график кнопкой PNG. Пометка под заголовком графика показывает, применён ли период.",
      "06_analytics",
    ],
    [
      "Регистрация",
      "Нажмите «Зарегистрироваться». После создания записи вернитесь ко входу и введите пароль.",
      "09_registration",
    ],
    [
      "Подтверждение удаления",
      "Проверьте, что выбрали нужную запись. Кнопка «Отмена» закрывает подтверждение без изменений.",
      "10_delete",
    ],
    [
      "Настройки и пароль",
      "В меню «Разное» можно изменить размер текста, тему и плотность строк. Для смены пароля введите старый пароль и дважды новый.",
      "07_settings",
    ],
    [
      "Смена пароля",
      "Введите действующий пароль и новый пароль дважды. При следующем входе используйте новый пароль.",
      "12_password",
    ],
    [
      "Распределение",
      "Откройте «Распределение участников» и подтвердите пересчёт. Участники без совместимых предпочтений или мест останутся без назначения.",
      "08_assignment",
    ],
  ];
  el("#work")!.innerHTML =
    header("Руководство пользователя", "", "") +
    `<div class="card card-pad help-content">${steps.map(([title, body, img]) => `<section><h2>${title}</h2><p>${body}</p><img loading="lazy" src="./manual/${img}.png" alt="${title}"></section>`).join("")}<h2>Ошибки</h2><p>Если вход недоступен, проверьте логин, пароль и запуск PostgreSQL. Сообщение об ограничении роли означает, что операция недоступна вашей записи. При ошибке связей удалите зависимые записи или выберите другой справочник. Для пустого отчёта уточните фильтр или исходные данные.</p></div>`;
}
function about() {
  el("#work")!.innerHTML =
    header(
      "О программе",
      "Визитная карточка программного продукта",
      "СПРАВКА",
    ) +
    `<div class="card card-pad about"><div class="brand-icon">CE</div><h2>CareerEvent</h2><p>Версия 2.0 · 2026</p><p>Информационная система профориентационного мероприятия для НГТУ, вариант 31.</p><p><b>Технологии:</b> Go, cgo, динамические библиотеки, TypeScript, Wails, PostgreSQL, HTML Canvas.</p><p><b>Модули:</b> tables, references, documents, analytics, utilities.</p><p><b>Разработка:</b> учебная работа по дисциплине «Базы данных».</p></div>`;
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
