import path from "path";
import { FastifyInstance } from "fastify";

export function buildWorkspacePath(
  app: FastifyInstance,
  workspaceId: string,
): string {
  return path.join(app.config.WORKSPACE_PATH, workspaceId);
}

export function buildProjectPath(
  app: FastifyInstance,
  workspaceId: string,
  projectId: string,
): string {
  return path.join(buildWorkspacePath(app, workspaceId), projectId);
}

export function resolveProjectPath(
  app: FastifyInstance,
  projectId: string,
): string | null {
  const workspaceId =
    app.indexingService.projectsIndex.getWorkspaceIdByProjectId(projectId);
  if (!workspaceId) return null;
  return buildProjectPath(app, workspaceId, projectId);
}
