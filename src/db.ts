import path from "path";

// Usamos o módulo nativo "node:sqlite", disponível a partir do Node 22.5+
// (estável e sem flag desde o Node 23.4+). Isso evita completamente o
// better-sqlite3, que exige compilar um binário nativo (node-gyp + Python +
// build tools) e costuma falhar em máquinas Windows sem esse ambiente
// configurado. Importamos via require + tipagem própria para não depender
// de uma versão específica de @types/node.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { DatabaseSync } = require("node:sqlite");

export interface StatementResult {
  lastInsertRowid: number | bigint;
  changes: number | bigint;
}
export interface Statement {
  run: (...params: any[]) => StatementResult;
  get: (...params: any[]) => any;
  all: (...params: any[]) => any[];
}
export interface DB {
  exec: (sql: string) => void;
  prepare: (sql: string) => Statement;
  close: () => void;
}

const dbPath = path.join(__dirname, "..", "finance.db");
export const db: DB = new DatabaseSync(dbPath);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  color TEXT NOT NULL DEFAULT '#5B6472'
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount REAL NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date);
CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);
`);

export const DEFAULT_CATEGORIES: { name: string; type: "income" | "expense"; color: string }[] = [
  { name: "Salário", type: "income", color: "#1F9D6E" },
  { name: "Freelance", type: "income", color: "#4FB286" },
  { name: "Investimentos", type: "income", color: "#8FCB7A" },
  { name: "Outras receitas", type: "income", color: "#B7DD9F" },
  { name: "Moradia", type: "expense", color: "#A8442E" },
  { name: "Alimentação", type: "expense", color: "#C0592F" },
  { name: "Transporte", type: "expense", color: "#D4A64B" },
  { name: "Saúde", type: "expense", color: "#B25C4E" },
  { name: "Lazer", type: "expense", color: "#8C6E63" },
  { name: "Outras despesas", type: "expense", color: "#5B6472" }
];
