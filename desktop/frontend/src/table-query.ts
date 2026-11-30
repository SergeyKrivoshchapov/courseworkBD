import type {
  Column,
  Meta,
  Option,
  TableFilter,
  TableQuery,
  TableSort,
} from "./bridge.js";

const defaultOperators = [
  ["eq", "Равно"],
  ["ne", "Не равно"],
];
const orderedOperators = [
  ["gt", "Больше"],
  ["gte", "Не меньше"],
  ["lt", "Меньше"],
  ["lte", "Не больше"],
];
const textOperators = [
  ["contains", "Содержит"],
  ["not_contains", "Не содержит"],
];
const nullOperators = [
  ["empty", "Не задано"],
  ["not_empty", "Задано"],
];

export function bindTableQuery(
  panel: HTMLDetailsElement,
  meta: Meta,
  query: TableQuery,
  names: Record<string, string>,
  labels: Record<string, string>,
  esc: (s: unknown) => string,
  apply: (filters: TableFilter[], sort: TableSort[]) => void,
) {
  const form = panel.querySelector("form")!;
  const columns = meta.columns;
  const enumOptions: Record<string, string[]> = {
    event_format: ["offline", "online"],
    participation_format: ["offline", "online"],
    certificate_type: ["participant", "winner", "prize_winner"],
  };
  const options = (column: Column): Option[] | undefined =>
    meta.options[column.name] ??
    enumOptions[column.name]?.map((value) => ({ value, label: labels[value] }));
  const inputType = (column: Column): string => {
    if (column.type === "date") return "date";
    if (
      /^(smallint|integer|bigint|numeric|real|double precision)/.test(
        column.type,
      )
    )
      return "number";
    return "text";
  };
  const operators = (column: Column) => [
    ...(inputType(column) === "text" || meta.options[column.name]
      ? textOperators
      : []),
    ...defaultOperators,
    ...(inputType(column) !== "text" && !options(column)
      ? orderedOperators
      : []),
    ...(column.nullable ? nullOperators : []),
  ];
  const find = (name: string) => columns.find((c) => c.name === name)!;
  const selected = (choices: Option[], value: string) =>
    choices
      .map(
        (c) =>
          `<option value="${esc(c.value)}" ${value === c.value ? "selected" : ""}>${esc(c.label)}</option>`,
      )
      .join("");
  const columnOptions = columns.map((c) => ({
    value: c.name,
    label: names[c.name] || c.name,
  }));
  const filters = query.filters.map((f) => ({ ...f }));
  const sort = query.sort.map((s) => ({ ...s }));

  const render = () => {
    form.innerHTML = `
      <fieldset><legend>Условия фильтрации</legend>
      ${filters
        .map((f, index) => {
          const column = find(f.column);
          const choices = options(column);
          const usesValue =
            f.operator !== "empty" && f.operator !== "not_empty";
          const valueControl =
            usesValue && choices && ["eq", "ne"].includes(f.operator)
              ? `<select class="field" data-value aria-label="Значение фильтра" required><option value="">Выберите значение</option>${selected(choices, f.value)}</select>`
              : usesValue
                ? `<input class="field" data-value aria-label="Значение фильтра" type="${f.operator.endsWith("contains") ? "text" : inputType(column)}" step="any" value="${esc(f.value)}" required>`
                : "<span></span>";
          return `<div class="query-row filter-row" data-filter="${index}">
          <select class="field" data-column aria-label="Столбец фильтра">${selected(columnOptions, f.column)}</select>
          <select class="field" data-operator aria-label="Условие фильтра">${selected(
            operators(column).map(([value, label]) => ({ value, label })),
            f.operator,
          )}</select>
          ${valueControl}
          <button class="button" type="button" data-remove aria-label="Удалить фильтр">×</button>
        </div>`;
        })
        .join("")}
      <button class="button" type="button" id="add-filter" ${filters.length >= 30 ? "disabled" : ""}>Добавить условие</button>
      </fieldset>
      <fieldset><legend>Порядок сортировки</legend>
      ${sort
        .map(
          (s, index) => `<div class="query-row sort-row" data-order="${index}">
        <select class="field" data-column aria-label="Столбец сортировки">${selected(
          columnOptions.filter(
            (c) =>
              c.value === s.column ||
              !sort.some((other) => other.column === c.value),
          ),
          s.column,
        )}</select>
        <select class="field" data-direction aria-label="Направление сортировки">
          <option value="asc" ${s.descending ? "" : "selected"}>По возрастанию</option>
          <option value="desc" ${s.descending ? "selected" : ""}>По убыванию</option>
        </select>
        <button class="button" type="button" data-remove aria-label="Удалить сортировку">×</button>
      </div>`,
        )
        .join("")}
      <button class="button" type="button" id="add-sort" ${sort.length >= columns.length ? "disabled" : ""}>Добавить столбец</button>
      </fieldset>
      <div class="row query-actions"><button class="button primary" type="submit">Применить</button><button class="button" type="button" id="reset-query">Сбросить</button></div>`;
    form.querySelectorAll<HTMLElement>("[data-filter]").forEach((row) => {
      const index = Number(row.dataset.filter);
      const filter = filters[index];
      row.querySelector<HTMLSelectElement>("[data-column]")!.onchange = (
        event,
      ) => {
        filter.column = (event.currentTarget as HTMLSelectElement).value;
        filter.operator = operators(find(filter.column))[0][0];
        filter.value = "";
        render();
      };
      row.querySelector<HTMLSelectElement>("[data-operator]")!.onchange = (
        event,
      ) => {
        filter.operator = (event.currentTarget as HTMLSelectElement).value;
        filter.value = "";
        render();
      };
      row
        .querySelector<HTMLInputElement | HTMLSelectElement>("[data-value]")
        ?.addEventListener("input", (event) => {
          filter.value = (event.currentTarget as HTMLInputElement).value;
        });
      row.querySelector<HTMLButtonElement>("[data-remove]")!.onclick = () => {
        filters.splice(index, 1);
        render();
      };
    });
    form.querySelectorAll<HTMLElement>("[data-order]").forEach((row) => {
      const index = Number(row.dataset.order);
      row.querySelector<HTMLSelectElement>("[data-column]")!.onchange = (
        event,
      ) => {
        sort[index].column = (event.currentTarget as HTMLSelectElement).value;
        render();
      };
      row.querySelector<HTMLSelectElement>("[data-direction]")!.onchange = (
        event,
      ) => {
        sort[index].descending =
          (event.currentTarget as HTMLSelectElement).value === "desc";
      };
      row.querySelector<HTMLButtonElement>("[data-remove]")!.onclick = () => {
        sort.splice(index, 1);
        render();
      };
    });
    form.querySelector<HTMLButtonElement>("#add-filter")!.onclick = () => {
      filters.push({
        column: columns[0].name,
        operator: operators(columns[0])[0][0],
        value: "",
      });
      render();
      form
        .querySelectorAll<HTMLSelectElement>("[data-filter] [data-column]")
        [filters.length - 1].focus();
    };
    form.querySelector<HTMLButtonElement>("#add-sort")!.onclick = () => {
      const next = columns.find((c) => !sort.some((s) => s.column === c.name))!;
      sort.push({ column: next.name, descending: false });
      render();
      form
        .querySelectorAll<HTMLSelectElement>("[data-order] [data-column]")
        [sort.length - 1].focus();
    };
    form.querySelector<HTMLButtonElement>("#reset-query")!.onclick = () => {
      filters.length = 0;
      sort.length = 0;
      apply([], []);
      render();
    };
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    apply(
      filters.map((f) => ({ ...f })),
      sort.map((s) => ({ ...s })),
    );
  };
  render();
}
