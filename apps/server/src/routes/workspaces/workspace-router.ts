import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
  CreateWorkspaceRequestSchema,
  UpdateWorkspaceRequestSchema,
  ReconciledWorkspaceItemObject,
} from "@renaissance/shared";
import { resolveCurrentUser } from "../../utils/resolveCurrentUser.js";
import { buildWorkspacePath } from "../../utils/workspacePaths.js";
import {
  WorkspaceParamsSchema,
  WorkspaceQuerySchema,
  WorkspaceReconcileQuerySchema,
} from "./types.js";
import { randomUUID } from "crypto";

export async function workspaceRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  const resolveUserId = (queryUserId?: string): string => {
    return queryUserId || resolveCurrentUser(app).id;
  };

  // GET /api/v1/workspaces/reconcile
  // Reconcile workspaces between SQLite and filesystem:
  // | DB record | Filesystem dir | Action |
  // | Exists    | Exists         | Verify and reuse. |
  // | Exists    | Missing        | Recreate the directory. |
  // | Missing   | Exists         | Identify as an orphan; keep it. |
  // | Missing   | Missing        | Nothing to reconcile. |
  typedApp.get(
    "/reconcile",
    {
      schema: {
        querystring: WorkspaceReconcileQuerySchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const userId = resolveUserId(request.query.user_id);
        const baseDir = app.config.WORKSPACE_PATH;

        await fs.mkdir(baseDir, { recursive: true });

        const dbWorkspaces =
          app.indexingService.workspacesIndex.getWorkspacesByUserId(userId);
        const dbWorkspaceMap = new Map(dbWorkspaces.map((ws) => [ws.name, ws]));

        const diskEntries = await fs.readdir(baseDir, { withFileTypes: true });
        const diskDirs = new Set(
          diskEntries
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name),
        );

        const reconciled: ReconciledWorkspaceItemObject[] = [];

        for (const ws of dbWorkspaces) {
          const wsPath = path.join(baseDir, ws.name);
          if (diskDirs.has(ws.name)) {
            reconciled.push({
              id: ws.id,
              name: ws.name,
              path: wsPath,
              status: "verified",
              userId,
            });
          } else {
            await fs.mkdir(wsPath, { recursive: true });
            reconciled.push({
              id: ws.id,
              name: ws.name,
              path: wsPath,
              status: "recreated",
              userId,
            });
          }
        }

        for (const dirName of diskDirs) {
          if (!dbWorkspaceMap.has(dirName)) {
            const wsPath = path.join(baseDir, dirName);
            reconciled.push({
              id: null,
              name: dirName,
              path: wsPath,
              status: "orphan",
              userId,
            });
          }
        }
        return reply.status(200).send(sendSuccess({ workspaces: reconciled }));
      } catch (error) {
        app.log.error(error, "Failed to reconcile workspaces");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/workspaces
  typedApp.get(
    "/",
    {
      schema: {
        querystring: WorkspaceQuerySchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const userId = resolveUserId(request.query.user_id);
        const workspaces =
          app.indexingService.workspacesIndex.getWorkspacesByUserId(userId);
        return reply.status(200).send(sendSuccess({ workspaces }));
      } catch (error) {
        app.log.error(error, "Failed to fetch workspaces");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // POST /api/v1/workspaces
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateWorkspaceRequestSchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const user = resolveCurrentUser(app);
        const { name } = request.body;
        const id = randomUUID();
        const workspacePath = buildWorkspacePath(app, id);

        await fs.mkdir(workspacePath, { recursive: true });
        const workspace = app.indexingService.workspacesIndex.createWorkspace({
          id: id,
          userId: user.id,
          name,
        });
        return reply.status(201).send(sendSuccess({ ...workspace, path: workspacePath }));
      } catch (error) {
        app.log.error(error, "Failed to create workspace");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/workspaces/:id
  typedApp.get(
    "/:id",
    {
      schema: {
        params: WorkspaceParamsSchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const workspace =
          app.indexingService.workspacesIndex.getWorkspaceById(id);
        if (!workspace) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }
        return reply.status(200).send(
          sendSuccess({
            ...workspace,
            path: buildWorkspacePath(app, workspace.id),
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to get workspace");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // PATCH /api/v1/workspaces/:id
  typedApp.patch(
    "/:id",
    {
      schema: {
        params: WorkspaceParamsSchema,
        body: UpdateWorkspaceRequestSchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { name } = request.body;
        const workspace =
          app.indexingService.workspacesIndex.updateWorkspaceNameById(id, name);
        if (!workspace) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }
        return reply.status(200).send(sendSuccess(workspace));
      } catch (error) {
        app.log.error(error, "Failed to update workspace");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // DELETE /api/v1/workspaces/:id
  typedApp.delete(
    "/:id",
    {
      schema: {
        params: WorkspaceParamsSchema,
        response: CARResponses,
        tags: ["Workspaces"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const workspacePath = buildWorkspacePath(app, id);

        const existing =
          app.indexingService.workspacesIndex.getWorkspaceById(id);
        if (!existing) {
          return reply.status(404).send(sendError(Errors.WORKSPACE_NOT_FOUND));
        }
        const currentUser = resolveCurrentUser(app);
        const userWorkspaces =
          app.indexingService.workspacesIndex.getWorkspacesByUserId(
            currentUser.id,
          );
        if (userWorkspaces.length <= 1) {
          return reply
            .status(400)
            .send(sendError(Errors.CANNOT_DELETE_LAST_WORKSPACE));
        }
        try {
          await fs.rm(workspacePath, { recursive: true, force: true });
        } catch (err) {
          return reply
            .status(500)
            .send(sendError(Errors.WORKSPACE_FS_DEL_FAILED));
        }
        const deleted =
          app.indexingService.workspacesIndex.deleteWorkspaceById(id);
        if (!deleted) {
          return reply.status(404).send(sendError(Errors.WORKSPACE_DEL_FAILED));
        }

        return reply.status(200).send(sendSuccess({ id, deleted: true }));
      } catch (error) {
        app.log.error(error, "Failed to delete workspace");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );
}
