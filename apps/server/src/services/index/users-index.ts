import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { UserObject } from "@renaissance/shared";
import { mapRowToUser } from "./mappers.js";
import {
  CreateUserInput,
  CreateUserInputSchema,
  UpdateUserDisplayNameInputSchema,
  UserRow,
} from "./models.js";
import { QueryLoader } from "./query_loader.js";

export class UsersIndex {
  constructor(
    private readonly db: DatabaseSync,
    private readonly queryLoader: QueryLoader,
  ) { }

  public getAllUsers(): UserObject[] {
    const sql = this.queryLoader.load("users/get_all_users.sql");
    const rows = this.db.prepare(sql).all() as unknown as UserRow[];
    return rows.map(mapRowToUser);
  }

  public getUserById(id: string): UserObject | null {
    const sql = this.queryLoader.load("users/get_user_by_id.sql");
    const row = this.db.prepare(sql).get(id) as UserRow | undefined;
    return row ? mapRowToUser(row) : null;
  }

  public createUser(input: CreateUserInput): UserObject {
    const parsed = CreateUserInputSchema.parse(input);
    const id = parsed.id ?? randomUUID();
    const now = new Date().toISOString();

    const sql = this.queryLoader.load("users/insert_user.sql");
    this.db.prepare(sql).run(id, parsed.displayName, now, now);
    return this.getUserById(id)!;
  }

  public ensureUser(input: CreateUserInput): UserObject {
    if (input.id) {
      const existing = this.getUserById(input.id);
      if (existing) {
        return existing;
      }
    }
    return this.createUser(input);
  }

  public updateUserDisplayName(
    id: string,
    displayName: string,
  ): UserObject | null {
    const parsed = UpdateUserDisplayNameInputSchema.parse({ displayName });
    const sql = this.queryLoader.load("users/update_user_display_name.sql");
    const result = this.db
      .prepare(sql)
      .run(parsed.displayName, new Date().toISOString(), id);
    if (Number(result.changes) === 0) {
      return null;
    }
    return this.getUserById(id);
  }

  public deleteUserById(id: string): boolean {
    const sql = this.queryLoader.load("users/delete_user_by_id.sql");
    const result = this.db.prepare(sql).run(id);
    return Number(result.changes) > 0;
  }
}
