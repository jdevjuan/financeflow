import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, DEFAULT_CATEGORIES } from "../db";
import { signToken } from "../middleware/auth";
import { requireAuth } from "../middleware/auth";
import { User } from "../types";

export const authRouter = Router();

authRouter.post("/register", (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (!name || !email || !password) {
    return res.status(400).json({ error: "Nome, e-mail e senha são obrigatórios." });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres." });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(String(email).toLowerCase());
  if (existing) {
    return res.status(409).json({ error: "Já existe uma conta com este e-mail." });
  }

  const passwordHash = bcrypt.hashSync(String(password), 10);

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)"
  );
  const result = insertUser.run(String(name).trim(), String(email).toLowerCase().trim(), passwordHash);
  const userId = result.lastInsertRowid as number;

  const insertCategory = db.prepare(
    "INSERT INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)"
  );
  try {
    db.exec("BEGIN");
    for (const cat of DEFAULT_CATEGORIES) {
      insertCategory.run(userId, cat.name, cat.type, cat.color);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const token = signToken({ userId, email: String(email).toLowerCase() });
  res.status(201).json({
    token,
    user: { id: userId, name, email: String(email).toLowerCase() }
  });
});

authRouter.post("/login", (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return res.status(400).json({ error: "E-mail e senha são obrigatórios." });
  }

  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(String(email).toLowerCase()) as User | undefined;

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({ error: "E-mail ou senha inválidos." });
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email }
  });
});

authRouter.get("/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT id, name, email, created_at FROM users WHERE id = ?")
    .get(req.userId);
  if (!user) return res.status(404).json({ error: "Usuário não encontrado." });
  res.json({ user });
});
