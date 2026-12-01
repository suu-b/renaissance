import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import path from "path";

import {
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
  CreateBranchRequestSchema,
  GetBranchDiffRequestSchema,
  MergeBranchRequestSchema,
} from "@renaissance/shared";
import {
  ListBranchesQuerySchema,
  BranchParamsSchema,
} from "./types.js";

export async function branchRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/v1/branches?projectId=...
  typedApp.get(
    "/",
    {
      schema: {
        querystring: ListBranchesQuerySchema,
        response: CARResponses,
        tags: ["Branches"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId } = request.query;
        const branches =
          app.indexingService.branchesIndex.getBranchesByProjectId(projectId);
        return reply.status(200).send(sendSuccess(branches));
      } catch (error) {
        app.log.error(error, "Failed to get branches");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // POST /api/v1/branches (Create branch)
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateBranchRequestSchema,
        response: CARResponses,
        tags: ["Branches"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId, name, fromBranch } = request.body;
        const effectiveName = name.trim();

        const existingBranch =
          app.indexingService.branchesIndex.getBranchByName(
            projectId,
            effectiveName,
          );
        if (existingBranch) {
          return reply
            .status(400)
            .send(sendError(Errors.BRANCH_ALREADY_EXISTS));
        }

        const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);

        if (fromBranch) {
          try {
            await app.vandcService.changeBranch(fromBranch, projectPath);
          } catch (err) {
            app.log.warn(err, `Failed to checkout base branch ${fromBranch}`);
          }
        }

        await app.vandcService.createBranch(effectiveName, projectPath);

        const branch = app.indexingService.branchesIndex.createBranch({
          projectId,
          name: effectiveName,
        });

        return reply.status(201).send(sendSuccess(branch));
      } catch (error) {
        app.log.error(error, "Failed to create branch");
        return reply.status(500).send(sendError(Errors.BRANCH_CREATE_FAILED));
      }
    },
  );

  // DELETE /api/v1/branches/:id
  typedApp.delete(
    "/:id",
    {
      schema: {
        params: BranchParamsSchema,
        response: CARResponses,
        tags: ["Branches"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const found =
          app.indexingService.branchesIndex.getBranchWithProjectId(id);
        if (!found) {
          return reply.status(404).send(sendError(Errors.BRANCH_NOT_FOUND));
        }

        const { branch, projectId } = found;
        const project =
          app.indexingService.projectsIndex.getProjectById(projectId);
        if (project && project.defaultBranch === id) {
          return reply
            .status(400)
            .send(sendError(Errors.CANNOT_DELETE_DEFAULT_BRANCH));
        }

        const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);
        try {
          await app.vandcService.deleteBranch(branch.name, projectPath);
        } catch (err) {
          app.log.warn(err, `Git branch deletion failed for ${branch.name}`);
        }

        app.indexingService.branchesIndex.deleteBranchById(id);
        return reply.status(200).send(sendSuccess({ id, deleted: true }));
      } catch (error) {
        app.log.error(error, "Failed to delete branch");
        return reply.status(500).send(sendError(Errors.BRANCH_DELETE_FAILED));
      }
    },
  );

  // POST /api/v1/branches/diff
  typedApp.post(
    "/diff",
    {
      schema: {
        body: GetBranchDiffRequestSchema,
        response: CARResponses,
        tags: ["Branches"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId, base, target } = request.body;
        const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);

        const changedFiles =
          await app.vandcService.getChangedFilesBetweenBranches(
            base,
            target,
            projectPath,
          );

        let diffs: any[] = [];
        if (changedFiles.length > 0) {
          diffs = await app.vandcService.getFilesDiff(
            base,
            target,
            changedFiles,
            projectPath,
          );
        }

        return reply.status(200).send(sendSuccess({ changedFiles, diffs }));
      } catch (error) {
        app.log.error(error, "Failed to get branch diff");
        return reply.status(500).send(sendError(Errors.BRANCH_DIFF_FAILED));
      }
    },
  );

  // POST /api/v1/branches/merge
  typedApp.post(
    "/merge",
    {
      schema: {
        body: MergeBranchRequestSchema,
        response: CARResponses,
        tags: ["Branches"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId, source, target, message } = request.body;
        const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);

        await app.vandcService.mergeBranches(
          target,
          source,
          undefined,
          undefined,
          message,
          projectPath,
        );

        return reply.status(200).send(
          sendSuccess({
            success: true,
            message: `Successfully merged ${source} into ${target}`,
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to merge branches");
        return reply.status(500).send(sendError(Errors.BRANCH_MERGE_FAILED));
      }
    },
  );
}
