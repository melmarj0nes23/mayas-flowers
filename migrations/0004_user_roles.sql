-- Migration 0004: Role-based access control table for Maya's Flower Shop Studio Admin

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('super_admin', 'admin', 'staff', 'customer')),
  assigned_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  invited_by_email TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role);
