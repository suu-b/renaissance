import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";

import {
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
  CreateBranchRequestSchema,
  GetBranchDiffRequestSchema,
  MergeBranchRequestSchema,
} from "@renaissance/shared";
import { resolveProjectPath } from "../../utils/workspacePaths.js";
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

        const projectPath = resolveProjectPath(app, projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const project =
          app.indexingService.projectsIndex.getProjectById(projectId);
        const sourceBranch = fromBranch
          ? (app.indexingService.branchesIndex.getBranchByName(
              projectId,
              fromBranch,
            ) ??
            app.indexingService.branchesIndex.getBranchById(fromBranch))
          : project?.defaultBranch
            ? app.indexingService.branchesIndex.getBranchById(
                project.defaultBranch,
              )
            : null;

        const checkoutTarget = fromBranch ?? sourceBranch?.name;
        if (checkoutTarget) {
          try {
            await app.vandcService.changeBranch(checkoutTarget, projectPath);
          } catch (err) {
            app.log.warn(err, `Failed to checkout base branch ${checkoutTarget}`);
          }
        }

        await app.vandcService.createBranch(effectiveName, projectPath);

        const branch = app.indexingService.branchesIndex.createBranch({
          projectId,
          name: effectiveName,
        });

        if (sourceBranch) {
          app.indexingService.chaptersIndex.copyBranchChapters(
            sourceBranch.id,
            branch.id,
          );
        }

        app.indexingService.projectsIndex.touchProject(projectId);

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

        const projectPath = resolveProjectPath(app, projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }
        try {
          await app.vandcService.deleteBranch(branch.name, projectPath);
        } catch (err) {
          app.log.warn(err, `Git branch deletion failed for ${branch.name}`);
        }

        app.indexingService.branchesIndex.deleteBranchById(id);
        app.indexingService.projectsIndex.touchProject(projectId);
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
        const projectPath = resolveProjectPath(app, projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        // GitProvider formats `${arg2}...${arg1}`, so pass (target, base) to compute `base...target`
        const changedFiles =
          await app.vandcService.getChangedFilesBetweenBranches(
            target,
            base,
            projectPath,
          );

        let diffs: any[] = [];
        if (changedFiles.length > 0) {
          diffs = await app.vandcService.getFilesDiff(
            target,
            base,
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
        const projectPath = resolveProjectPath(app, projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        await app.vandcService.mergeBranches(
          target,
          source,
          undefined,
          undefined,
          message,
          projectPath,
        );

        const sourceBranch =
          app.indexingService.branchesIndex.getBranchByName(
            projectId,
            source,
          ) ?? app.indexingService.branchesIndex.getBranchById(source);
        const targetBranch =
          app.indexingService.branchesIndex.getBranchByName(
            projectId,
            target,
          ) ?? app.indexingService.branchesIndex.getBranchById(target);

        if (sourceBranch && targetBranch) {
          app.indexingService.chaptersIndex.mergeBranchChapters(
            sourceBranch.id,
            targetBranch.id,
          );
          app.indexingService.branchesIndex.touchBranch(targetBranch.id);

          // Remove any target-branch chapter rows whose files were deleted by the merge
          const filesOnTarget = new Set(
            await app.vandcService.getFileNames(projectPath),
          );
          const targetChapters =
            app.indexingService.chaptersIndex.getChaptersByBranchId(
              projectId,
              targetBranch.id,
            );
          for (const ch of targetChapters) {
            if (!filesOnTarget.has(`${ch.id}.json`)) {
              app.indexingService.chaptersIndex.deleteChapterFromBranch(
                ch.id,
                targetBranch.id,
              );
            }
          }
        }

        app.indexingService.projectsIndex.touchProject(projectId);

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
