import fs from "node:fs";
import { FastifyInstance } from "fastify";
import { UserObject, UserSchema } from "@renaissance/shared";

/**
 * Reads the active user profile from `app.config.USER_PROFILE_PATH`
 * and resolves the corresponding user from SQLite.
 */
export function resolveCurrentUser(app: FastifyInstance): UserObject {
  const raw = fs.readFileSync(app.config.USER_PROFILE_PATH, "utf-8");
  const { id } = UserSchema.parse(JSON.parse(raw));

  const user = app.indexingService.usersIndex.getUserById(id);
  if (!user) {
    throw new Error(`Current user '${id}' does not exist in database`);
  }

  return user;
}
