export type TransactionType = "income" | "expense";

export interface User {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface Category {
  id: number;
  user_id: number;
  name: string;
  type: TransactionType;
  color: string;
}

export interface Transaction {
  id: number;
  user_id: number;
  category_id: number | null;
  type: TransactionType;
  amount: number;
  description: string;
  date: string; // YYYY-MM-DD
  created_at: string;
}

export interface AuthPayload {
  userId: number;
  email: string;
}

// Extend Express Request to carry the authenticated user id
declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}
