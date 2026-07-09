import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";

export const categoriesRouter = Router();
categoriesRouter.use(requireAuth);

categoriesRouter.get("/", (req, res) => {
  const categories = db
    .prepare("SELECT * FROM categories WHERE user_id = ? ORDER BY type, name")
    .all(req.userId);
  res.json({ categories });
});

categoriesRouter.post("/", (req, res) => {
  const { name, type, color } = req.body ?? {};
  if (!name || !type || !["income", "expense"].includes(type)) {
    return res.status(400).json({ error: "Nome e tipo (income/expense) são obrigatórios." });
  }

  const result = db
    .prepare("INSERT INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)")
    .run(req.userId, String(name).trim(), type, color || "#5B6472");

  const category = db.prepare("SELECT * FROM categories WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ category });
});

categoriesRouter.put("/:id", (req, res) => {
  const { id } = req.params;
  const existing = db
    .prepare("SELECT * FROM categories WHERE id = ? AND user_id = ?")
    .get(id, req.userId);
  if (!existing) return res.status(404).json({ error: "Categoria não encontrada." });

  const { name, type, color } = req.body ?? {};
  db.prepare("UPDATE categories SET name = ?, type = ?, color = ? WHERE id = ?").run(
    name ?? (existing as any).name,
    type ?? (existing as any).type,
    color ?? (existing as any).color,
    id
  );

  const category = db.prepare("SELECT * FROM categories WHERE id = ?").get(id);
  res.json({ category });
});

categoriesRouter.delete("/:id", (req, res) => {
  const { id } = req.params;
  const existing = db
    .prepare("SELECT * FROM categories WHERE id = ? AND user_id = ?")
    .get(id, req.userId);
  if (!existing) return res.status(404).json({ error: "Categoria não encontrada." });

  db.prepare("DELETE FROM categories WHERE id = ?").run(id);
  res.status(204).send();
});
