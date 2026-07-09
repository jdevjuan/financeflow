import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

// GET /api/reports/summary?month=7&year=2026
reportsRouter.get("/summary", (req, res) => {
  const { month, year } = req.query;

  let query = `
    SELECT type, COALESCE(SUM(amount), 0) AS total
    FROM transactions
    WHERE user_id = ?
  `;
  const params: any[] = [req.userId];

  if (year) {
    query += " AND strftime('%Y', date) = ?";
    params.push(String(year).padStart(4, "0"));
  }
  if (month) {
    query += " AND strftime('%m', date) = ?";
    params.push(String(month).padStart(2, "0"));
  }
  query += " GROUP BY type";

  const rows = db.prepare(query).all(...params) as { type: string; total: number }[];
  const income = rows.find((r) => r.type === "income")?.total ?? 0;
  const expense = rows.find((r) => r.type === "expense")?.total ?? 0;

  res.json({ income, expense, balance: income - expense });
});

// GET /api/reports/by-category?month=7&year=2026&type=expense
reportsRouter.get("/by-category", (req, res) => {
  const { month, year, type } = req.query;

  let query = `
    SELECT c.id AS category_id, c.name, c.color, t.type, COALESCE(SUM(t.amount), 0) AS total
    FROM transactions t
    LEFT JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = ?
  `;
  const params: any[] = [req.userId];

  if (year) {
    query += " AND strftime('%Y', t.date) = ?";
    params.push(String(year).padStart(4, "0"));
  }
  if (month) {
    query += " AND strftime('%m', t.date) = ?";
    params.push(String(month).padStart(2, "0"));
  }
  if (type && ["income", "expense"].includes(String(type))) {
    query += " AND t.type = ?";
    params.push(type);
  }

  query += " GROUP BY c.id, t.type ORDER BY total DESC";

  const rows = db.prepare(query).all(...params);
  res.json({ categories: rows });
});

// GET /api/reports/trend?months=12  -> últimos N meses (receita/despesa por mês)
reportsRouter.get("/trend", (req, res) => {
  const months = Math.min(Number(req.query.months) || 12, 24);

  const query = `
    SELECT strftime('%Y-%m', date) AS period, type, COALESCE(SUM(amount), 0) AS total
    FROM transactions
    WHERE user_id = ? AND date >= date('now', ?)
    GROUP BY period, type
    ORDER BY period ASC
  `;

  const rows = db
    .prepare(query)
    .all(req.userId, `-${months} months`) as { period: string; type: string; total: number }[];

  const byPeriod: Record<string, { income: number; expense: number }> = {};
  for (const row of rows) {
    if (!byPeriod[row.period]) byPeriod[row.period] = { income: 0, expense: 0 };
    if (row.type === "income") byPeriod[row.period].income = row.total;
    if (row.type === "expense") byPeriod[row.period].expense = row.total;
  }

  const trend = Object.entries(byPeriod).map(([period, values]) => ({ period, ...values }));
  res.json({ trend });
});
