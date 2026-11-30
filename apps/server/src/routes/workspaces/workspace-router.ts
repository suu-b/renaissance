import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import fs from "node:fs";
import path from "node:path";
import {
    CARResponses,
    sendSuccess,
    sendError,
    Errors,
    CreateWorkspaceRequestSchema,
    UpdateWorkspaceRequestSchema,
    ReconciledWorkspaceItemObject
} from "@renaissance/shared";
import { getUserProfileOrNull } from "../../utils/userProfile.js";
import {
    WorkspaceParamsSchema,
    WorkspaceQuerySchema,
    WorkspaceReconcileQuerySchema
} from "./types.js";

export async function workspaceRouter(app: FastifyInstance) {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    const resolveCurrentUser = (queryUserId?: string) => {
        if (queryUserId) {
            return { id: queryUserId };
        }
        const fileProfile = getUserProfileOrNull(app.config.USER_PROFILE_PATH);
        if (fileProfile?.id) {
            return app.indexService.ensureUser({ id: fileProfile.id, displayName: fileProfile.displayName || "Guest" });
        }
        const existingUsers = app.indexService.getAllUsers();
        if (existingUsers.length > 0) {
            return existingUsers[0];
        }
        return app.indexService.ensureUser({ id: "default-user", displayName: "Guest" });
    };

    // GET /api/v1/workspaces/reconcile or POST /api/v1/workspaces/reconcile
    // Reconcile workspaces between SQLite and filesystem:
    // | DB record | Filesystem dir | Action |
    // | Exists    | Exists         | Verify and reuse. |
    // | Exists    | Missing        | Recreate the directory. |
    // | Missing   | Exists         | Identify as an orphan; keep it. |
    // | Missing   | Missing        | Nothing to reconcile. |
    typedApp.get("/reconcile", {
        schema: {
            querystring: WorkspaceReconcileQuerySchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const user = resolveCurrentUser(request.query.user_id);
            const baseDir = app.config.WORKSPACE_PATH;

            if (!fs.existsSync(baseDir)) {
                fs.mkdirSync(baseDir, { recursive: true });
            }

            const dbWorkspaces = app.indexService.getAllWorkspaces(user.id);
            const dbWorkspaceMap = new Map(dbWorkspaces.map(ws => [ws.name, ws]));

            const diskEntries = fs.readdirSync(baseDir, { withFileTypes: true });
            const diskDirs = new Set(
                diskEntries.filter(entry => entry.isDirectory()).map(entry => entry.name)
            );

            const reconciled: ReconciledWorkspaceItemObject[] = [];

            // 1. Process DB records (Exists in DB)
            for (const ws of dbWorkspaces) {
                const wsPath = path.join(baseDir, ws.name);
                if (diskDirs.has(ws.name)) {
                    // Exists in DB + Exists on FS -> Verify and reuse
                    reconciled.push({
                        id: ws.id,
                        name: ws.name,
                        path: wsPath,
                        status: "verified",
                        userId: ws.userId
                    });
                } else {
                    // Exists in DB + Missing on FS -> Recreate directory
                    fs.mkdirSync(wsPath, { recursive: true });
                    reconciled.push({
                        id: ws.id,
                        name: ws.name,
                        path: wsPath,
                        status: "recreated",
                        userId: ws.userId
                    });
                }
            }

            // 2. Process FS directories missing in DB (Orphans)
            for (const dirName of diskDirs) {
                if (!dbWorkspaceMap.has(dirName)) {
                    const wsPath = path.join(baseDir, dirName);
                    reconciled.push({
                        id: null,
                        name: dirName,
                        path: wsPath,
                        status: "orphan",
                        userId: user.id
                    });
                }
            }

            return reply.status(200).send(sendSuccess({ workspaces: reconciled }));
        } catch (error) {
            app.log.error(error, "Failed to reconcile workspaces");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // GET /api/v1/workspaces
    typedApp.get("/", {
        schema: {
            querystring: WorkspaceQuerySchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const user = resolveCurrentUser(request.query.user_id);
            const workspaces = app.indexService.getAllWorkspaces(user.id);
            return reply.status(200).send(sendSuccess({ workspaces }));
        } catch (error) {
            app.log.error(error, "Failed to fetch workspaces");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // POST /api/v1/workspaces
    typedApp.post("/", {
        schema: {
            body: CreateWorkspaceRequestSchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const user = resolveCurrentUser();
            const { name } = request.body;
            const workspaceId = app.indexService.createWorkspace({
                userId: user.id,
                name
            });
            const workspace = app.indexService.getWorkspaceById(workspaceId);
            return reply.status(201).send(sendSuccess(workspace));
        } catch (error) {
            app.log.error(error, "Failed to create workspace");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // GET /api/v1/workspaces/:id
    typedApp.get("/:id", {
        schema: {
            params: WorkspaceParamsSchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const workspace = app.indexService.getWorkspaceById(id);
            if (!workspace) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }
            return reply.status(200).send(sendSuccess(workspace));
        } catch (error) {
            app.log.error(error, "Failed to get workspace");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // PATCH /api/v1/workspaces/:id
    typedApp.patch("/:id", {
        schema: {
            params: WorkspaceParamsSchema,
            body: UpdateWorkspaceRequestSchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const { name } = request.body;
            const updated = app.indexService.updateWorkspace(id, name);
            if (!updated) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }
            const workspace = app.indexService.getWorkspaceById(id);
            return reply.status(200).send(sendSuccess(workspace));
        } catch (error) {
            app.log.error(error, "Failed to update workspace");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // DELETE /api/v1/workspaces/:id
    typedApp.delete("/:id", {
        schema: {
            params: WorkspaceParamsSchema,
            response: CARResponses,
            tags: ["Workspaces"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const deleted = app.indexService.deleteWorkspace(id);
            if (!deleted) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }
            return reply.status(200).send(sendSuccess({ id, deleted: true }));
        } catch (error) {
            app.log.error(error, "Failed to delete workspace");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });
}
