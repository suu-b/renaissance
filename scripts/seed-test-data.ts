#!/usr/bin/env tsx

/**
 * Seed Test Data Script for Renaissance
 * 
 * Usage:
 *   pnpm seed
 *   pnpm seed --clean
 *   pnpm seed --db=/custom/path/to/renaissance.db --workspaces=/custom/path/to/workspace
 * 
 * Flags:
 *   --clean        Wipes seeded test users & workspaces before inserting
 *   --reset-all    Wipes all users, workspaces, and workspace directories
 *   --db=<path>    Custom SQLite database path (default: ~/renaissance/data/renaissance.db)
 *   --ws=<path>    Custom workspace base directory (default: ~/renaissance/workspace)
 */

import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";

const args = process.argv.slice(2);
const cleanMode = args.includes("--clean");
const resetAll = args.includes("--reset-all");

const dbArg = args.find(a => a.startsWith("--db="))?.split("=")[1];
const wsArg = args.find(a => a.startsWith("--ws="))?.split("=")[1];

const baseDir = path.join(os.homedir(), "renaissance");
const dbPath = dbArg || path.join(baseDir, "data", "renaissance.db");
const wsBaseDir = wsArg || path.join(baseDir, "workspace");

console.log("🌱 Renaissance Test Seeder");
console.log(`   Database:   ${dbPath}`);
console.log(`   Workspaces: ${wsBaseDir}\n`);

if (!fs.existsSync(dbPath)) {
  console.error(`❌ Database file not found at: ${dbPath}`);
  console.error("   Run the application or migrations first to create the base database.");
  process.exit(1);
}

const db = new DatabaseSync(dbPath);

// Define Mock Test Users
const TEST_USERS = [
  { id: "test-user-alice", displayName: "Alice Walker (Poet)" },
  { id: "test-user-bob", displayName: "Bob Vance (Novelist)" },
  { id: "test-user-clara", displayName: "Clara Schumann (Essayist)" }
];

// Define Mock Workspaces per user
const TEST_WORKSPACES: Record<string, string[]> = {
  "test-user-alice": ["Haikus & Sonnets", "Summer Anthologies"],
  "test-user-bob": ["Sci-Fi Novel Drafts", "Character Sketches", "Worldbuilding Codex"],
  "test-user-clara": ["Critiques & Essays", "Research Journal"]
};

if (resetAll) {
  console.log("⚠️  Resetting ALL users and workspaces...");
  db.prepare("DELETE FROM workspaces").run();
  db.prepare("DELETE FROM users").run();
  console.log("   Cleared database tables.");
} else if (cleanMode) {
  console.log("🧹 Cleaning previous test seed users and workspaces...");
  for (const user of TEST_USERS) {
    db.prepare("DELETE FROM workspaces WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
  }
}

// Ensure workspace base directory exists
if (!fs.existsSync(wsBaseDir)) {
  fs.mkdirSync(wsBaseDir, { recursive: true });
}

console.log("✨ Seeding test profiles and workspaces:\n");

const insertUserStmt = db.prepare(`
  INSERT INTO users (id, display_name, created_at)
  VALUES (?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name
`);

const insertWsStmt = db.prepare(`
  INSERT INTO workspaces (id, user_id, name, created_at)
  VALUES (?, ?, ?, ?)
`);

for (const user of TEST_USERS) {
  const now = new Date().toISOString();
  insertUserStmt.run(user.id, user.displayName, now);
  console.log(`👤 Profile: "${user.displayName}" [ID: ${user.id}]`);

  const workspaces = TEST_WORKSPACES[user.id] || [];
  for (const wsName of workspaces) {
    // Check if workspace already exists in DB for this user
    const existing = db.prepare("SELECT id FROM workspaces WHERE user_id = ? AND name = ?").get(user.id, wsName) as any;
    let wsId = existing?.id;

    if (!wsId) {
      wsId = randomUUID();
      insertWsStmt.run(wsId, user.id, wsName, now);
    }

    // Ensure corresponding directory on filesystem exists so reconcile verifies it
    const wsDir = path.join(wsBaseDir, wsName);
    if (!fs.existsSync(wsDir)) {
      fs.mkdirSync(wsDir, { recursive: true });
    }

    console.log(`   📁 Workspace: "${wsName}" -> ${wsDir}`);
  }
  console.log("");
}

// List all current profiles in DB
const allUsers = db.prepare("SELECT id, display_name, created_at FROM users").all() as any[];
const allWs = db.prepare("SELECT id, user_id, name FROM workspaces").all() as any[];

console.log(`\n🎉 Done! Current DB Summary:`);
console.log(`   Total Users:      ${allUsers.length}`);
console.log(`   Total Workspaces: ${allWs.length}`);
console.log("\nUsers in database:");
for (const u of allUsers) {
  const wsCount = allWs.filter(w => w.user_id === u.id).length;
  console.log(`   - ${u.display_name} (${u.id}): ${wsCount} workspace(s)`);
}
