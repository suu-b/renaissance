import { FastifyInstance } from "fastify";

import { userRouter } from "./user/user-router.js";
import { workspaceRouter } from "./workspaces/workspace-router.js";
import { projectRouter } from "./projects/project-router.js";
import { branchRouter } from "./branches/branch-router.js";
import { chapterRouter } from "./chapters/chapter-router.js";
import { noteRouter } from "./notes/note-router.js";

export async function router(app: FastifyInstance) {
  await app.register(userRouter, { prefix: "/user" });
  await app.register(userRouter, { prefix: "/users" });
  await app.register(workspaceRouter, { prefix: "/workspaces" });
  await app.register(projectRouter, { prefix: "/projects" });
  await app.register(branchRouter, { prefix: "/branches" });
  await app.register(chapterRouter, { prefix: "/chapters" });
  await app.register(noteRouter, { prefix: "/notes" });
}
