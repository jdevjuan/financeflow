import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";

export const transactionsRouter = Router();
transactionsRouter.use(requireAuth);

// GET /api/transactions?month=7&year=2026&type=expense&categoryId=3&search=mercado
transactionsRouter.get("/", (req, res) => {
  const { month, year, type, categoryId, search } = req.query;

  let query = `
    SELECT t.*, c.name AS category_name, c.color AS category_color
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
  if (categoryId) {
    query += " AND t.category_id = ?";
    params.push(categoryId);
  }
  if (search) {
    query += " AND t.description LIKE ?";
    params.push(`%${search}%`);
  }

  query += " ORDER BY t.date DESC, t.id DESC";

  const transactions = db.prepare(query).all(...params);
  res.json({ transactions });
});

transactionsRouter.post("/", (req, res) => {
  const { categoryId, type, amount, description, date } = req.body ?? {};

  if (!type || !["income", "expense"].includes(type)) {
    return res.status(400).json({ error: "Tipo (income/expense) é obrigatório." });
  }
  const numAmount = Number(amount);
  if (!numAmount || numAmount <= 0) {
    return res.status(400).json({ error: "Valor deve ser maior que zero." });
  }
  if (!date) {
    return res.status(400).json({ error: "Data é obrigatória." });
  }

  const result = db
    .prepare(
      "INSERT INTO transactions (user_id, category_id, type, amount, description, date) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(req.userId, categoryId || null, type, numAmount, description || "", date);

  const transaction = db
    .prepare(
      `SELECT t.*, c.name AS category_name, c.color AS category_color
       FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?`
    )
    .get(result.lastInsertRowid);

  res.status(201).json({ transaction });
});

transactionsRouter.put("/:id", (req, res) => {
  const { id } = req.params;
  const existing = db
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .get(id, req.userId) as any;
  if (!existing) return res.status(404).json({ error: "Transação não encontrada." });

  const { categoryId, type, amount, description, date } = req.body ?? {};

  db.prepare(
    `UPDATE transactions
     SET category_id = ?, type = ?, amount = ?, description = ?, date = ?
     WHERE id = ?`
  ).run(
    categoryId !== undefined ? categoryId : existing.category_id,
    type ?? existing.type,
    amount !== undefined ? Number(amount) : existing.amount,
    description !== undefined ? description : existing.description,
    date ?? existing.date,
    id
  );

  const transaction = db
    .prepare(
      `SELECT t.*, c.name AS category_name, c.color AS category_color
       FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?`
    )
    .get(id);
  res.json({ transaction });
});

transactionsRouter.delete("/:id", (req, res) => {
  const { id } = req.params;
  const existing = db
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .get(id, req.userId);
  if (!existing) return res.status(404).json({ error: "Transação não encontrada." });

  db.prepare("DELETE FROM transactions WHERE id = ?").run(id);
  res.status(204).send();
});
