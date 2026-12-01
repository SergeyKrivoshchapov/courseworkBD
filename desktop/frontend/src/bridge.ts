export type Value = string | number | boolean | null;
export type Row = Record<string, Value>;
export type Menu = {
  id: number;
  parent: number;
  caption: string;
  module: string;
  handler: string;
  entity: string;
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};
export type LoginInfo = { username: string; role: string; menu: Menu[] };
export type Column = {
  name: string;
  type: string;
  nullable: boolean;
  default: string;
  identity: boolean;
  primary: boolean;
  foreign: string;
  maxLength: number;
};
export type Option = { value: string; label: string };
export type Meta = {
  name: string;
  columns: Column[];
  options: Record<string, Option[]>;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};
export type Result = { columns: string[]; rows: Row[]; total: number };
export type Chart = {
  key: string;
  title: string;
  kind: string;
  labels: string[];
  values: number[];
  dated: boolean;
};
export type Dashboard = { charts: Chart[]; updated: string };

declare global {
  interface Window {
    go?: {
      main?: {
        DesktopApp?: Record<string, (...args: unknown[]) => Promise<unknown>>;
      };
    };
  }
}
export async function api<T>(method: string, ...args: unknown[]): Promise<T> {
  const fn = window.go?.main?.DesktopApp?.[method];
  if (!fn)
    throw new Error("Сервис приложения недоступен. Откройте приложение «Профориентационные мероприятия».");
  return (await fn(...args)) as T;
}

export type TableFilter = {
  column: string;
  operator: string;
  value: string;
};
export type TableSort = { column: string; descending: boolean };
export type TableQuery = {
  search: string;
  filters: TableFilter[];
  sort: TableSort[];
};
