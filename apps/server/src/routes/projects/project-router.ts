import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { promises as fs } from "fs";
import { randomUUID } from "crypto";
import path from "path";

import {
  SearchProjectRequestSchema,
  CreateProjectRequestSchema,
  UpdateProjectRequestSchema,
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
} from "@renaissance/shared";

import { DataService } from "../../services/dataService.js";
import { resolveCurrentUser } from "../../utils/resolveCurrentUser.js";
import {
  ProjectParamsSchema,
  ListProjectsQuerySchema,
  ProjectHistoryQuerySchema,
} from "./types.js";

export async function projectRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  const resolveWorkspaceId = (workspaceId?: string): string => {
    if (workspaceId) return workspaceId;
    const existing = app.indexingService.workspacesIndex.getAllWorkspaces();
    if (existing.length > 0) return existing[0].id;
    const user = resolveCurrentUser(app);
    return app.indexingService.workspacesIndex.createWorkspace({
      userId: user.id,
      name: "Default Workspace",
    }).id;
  };

  // GET /api/v1/projects
  typedApp.get(
    "/",
    {
      schema: {
        querystring: ListProjectsQuerySchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { workspaceId, limit, offset } = request.query;
        const projects = workspaceId
          ? app.indexingService.projectsIndex.getProjectsByWorkspace(workspaceId)
          : app.indexingService.projectsIndex.getAllProjects();
        const result = DataService.processSearch(projects, { limit, offset });

        return reply.status(200).send(
          sendSuccess({
            projects: result.items,
            total: result.total,
            limit: result.limit,
            offset: result.offset,
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to list projects");
        return reply.status(500).send(sendError(Errors.PROJECT_GET_FAILED));
      }
    },
  );

  // POST /api/v1/projects/search
  typedApp.post(
    "/search",
    {
      schema: {
        body: SearchProjectRequestSchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { workspaceId, limit, offset, sort, filters, fields } =
          request.body;
        const projects = workspaceId
          ? app.indexingService.projectsIndex.getProjectsByWorkspace(workspaceId)
          : app.indexingService.projectsIndex.getAllProjects();
        const result = DataService.processSearch(projects, {
          limit,
          offset,
          sort,
          filters,
          fields,
        });

        return reply.status(200).send(
          sendSuccess({
            projects: result.items,
            total: result.total,
            limit: result.limit,
            offset: result.offset,
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to search projects");
        return reply.status(500).send(sendError(Errors.PROJECT_GET_FAILED));
      }
    },
  );

  // POST /api/v1/projects (Create)
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateProjectRequestSchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { name, description = "", workspaceId } = request.body;
        const id = randomUUID();
        const targetWorkspaceId = resolveWorkspaceId(workspaceId);
        const localProjectPath = path.join(app.config.WORKSPACE_PATH, id);

        // 1. Create directory
        await fs.mkdir(localProjectPath, { recursive: true });

        // 2. Initialize Git repo
        await app.vandcService.init(localProjectPath);

        // 3. Create initial commit with README.md
        const readmePath = path.join(localProjectPath, "README.md");
        await app.vandcService.scopedSaved(
          readmePath,
          `# ${name}\n\n${description}`,
          "Initial commit",
          "utf-8",
          localProjectPath,
        );

        // 4. Create SQLite project record
        const project = app.indexingService.projectsIndex.createProject({
          id,
          workspaceId: targetWorkspaceId,
          name,
          description,
          defaultBranch: null,
        });

        // 5. Create default "main" branch in DB & Git
        const branch = app.indexingService.branchesIndex.createBranch({
          projectId: project.id,
          name: "main",
        });

        try {
          await app.vandcService.createBranch("main", localProjectPath);
          await app.vandcService.changeBranch("main", localProjectPath);
        } catch (err) {
          app.log.warn(
            err,
            "Git main branch already exists or initialized by git init",
          );
        }

        // 6. Update project default branch reference
        const updatedProject =
          app.indexingService.projectsIndex.updateProjectById(project.id, {
            defaultBranch: branch.id,
          });

        return reply.status(201).send(sendSuccess(updatedProject ?? project));
      } catch (error) {
        app.log.error(error, "Failed to create project");
        return reply.status(500).send(sendError(Errors.PROJECT_CREATE_FAILED));
      }
    },
  );

  // GET /api/v1/projects/:id
  typedApp.get(
    "/:id",
    {
      schema: {
        params: ProjectParamsSchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const project = app.indexingService.projectsIndex.getProjectById(id);
        if (!project) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }
        return reply.status(200).send(sendSuccess(project));
      } catch (error) {
        app.log.error(error, "Failed to get project");
        return reply.status(500).send(sendError(Errors.PROJECT_GET_FAILED));
      }
    },
  );

  // PATCH /api/v1/projects/:id
  typedApp.patch(
    "/:id",
    {
      schema: {
        params: ProjectParamsSchema,
        body: UpdateProjectRequestSchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { name, description } = request.body;

        const existing = app.indexingService.projectsIndex.getProjectById(id);
        if (!existing) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        if (name === undefined && description === undefined) {
          return reply.status(200).send(sendSuccess(existing));
        }

        const updated = app.indexingService.projectsIndex.updateProjectById(id, {
          name,
          description,
        });
        return reply.status(200).send(sendSuccess(updated));
      } catch (error) {
        app.log.error(error, "Failed to update project");
        return reply.status(500).send(sendError(Errors.PROJECT_UPDATE_FAILED));
      }
    },
  );

  // DELETE /api/v1/projects/:id
  typedApp.delete(
    "/:id",
    {
      schema: {
        params: ProjectParamsSchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const existing = app.indexingService.projectsIndex.getProjectById(id);
        if (!existing) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const projectPath = path.join(app.config.WORKSPACE_PATH, id);
        try {
          await fs.rm(projectPath, { recursive: true, force: true });
        } catch (err) {
          app.log.warn(err, `Failed to delete directory ${projectPath}`);
        }

        app.indexingService.projectsIndex.deleteProjectById(id);
        return reply.status(200).send(sendSuccess({ id, deleted: true }));
      } catch (error) {
        app.log.error(error, "Failed to delete project");
        return reply.status(500).send(sendError(Errors.PROJECT_DELETE_FAILED));
      }
    },
  );

  // GET /api/v1/projects/:id/history
  typedApp.get(
    "/:id/history",
    {
      schema: {
        params: ProjectParamsSchema,
        querystring: ProjectHistoryQuerySchema,
        response: CARResponses,
        tags: ["Projects"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { branch, branchId, limit } = request.query;
        const projectPath = path.join(app.config.WORKSPACE_PATH, id);

        let targetBranchName = branch;
        if (!targetBranchName && branchId) {
          const b = app.indexingService.branchesIndex.getBranchById(branchId);
          if (b) targetBranchName = b.name;
        }

        if (targetBranchName) {
          try {
            await app.vandcService.changeBranch(targetBranchName, projectPath);
          } catch (err) {
            app.log.warn(err, `Could not switch to branch ${targetBranchName}`);
          }
        }

        const history = await app.vandcService.getScopedHistory(
          projectPath,
          limit,
        );
        return reply.status(200).send(sendSuccess(history));
      } catch (error) {
        app.log.error(error, "Failed to get project history");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );
}
