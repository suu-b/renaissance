import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { promises as fs } from "fs";
import path from "path";

import {
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
  CreateChapterRequestSchema,
  UpdateChapterRequestSchema,
  SaveChapterRequestSchema,
  BulkDeleteChapterRequestSchema,
} from "@renaissance/shared";

import {
  ListChaptersQuerySchema,
  ChapterParamsSchema,
  ChapterBranchQuerySchema,
  ChapterContentQuerySchema,
  ChapterDiffQuerySchema,
} from "./types.js";
import { resolveProjectPath } from "../../utils/workspacePaths.js";

const defaultSlateContent = [
  {
    type: "paragraph",
    children: [{ text: "" }],
  },
];

export async function chapterRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  const resolveTargetBranchId = (
    projectId: string,
    branchIdOrName?: string,
  ): string | null => {
    if (branchIdOrName) {
      const byId =
        app.indexingService.branchesIndex.getBranchById(branchIdOrName);
      if (byId) return byId.id;
      const byName = app.indexingService.branchesIndex.getBranchByName(
        projectId,
        branchIdOrName,
      );
      if (byName) return byName.id;
      return null;
    }

    return (
      app.indexingService.projectsIndex.getProjectById(projectId)
        ?.defaultBranch ?? null
    );
  };

  const ensureBranchCheckedOut = async (
    projectPath: string,
    branchNameOrId?: string,
  ) => {
    if (!branchNameOrId) return;
    let branchName = branchNameOrId;
    const branchObj =
      app.indexingService.branchesIndex.getBranchById(branchNameOrId);
    if (branchObj) branchName = branchObj.name;
    try {
      await app.vandcService.changeBranch(branchName, projectPath);
    } catch (err) {
      app.log.warn(err, `Failed to checkout branch ${branchName}`);
    }
  };

  const deleteChapterOnBranch = async (
    chapterId: string,
    branchId: string,
    projectPath: string,
  ) => {
    await ensureBranchCheckedOut(projectPath, branchId);

    const fileName = `${chapterId}.json`;
    const filePath = path.join(projectPath, fileName);
    try {
      await fs.unlink(filePath);
      await app.vandcService.deleteFile(filePath, projectPath);
    } catch (err) {
      app.log.warn(err, `File deletion or commit failed for ${fileName}`);
    }

    app.indexingService.chaptersIndex.deleteChapterFromBranch(
      chapterId,
      branchId,
    );
  };

  // GET /api/v1/chapters?projectId=...&branchId=...
  typedApp.get(
    "/",
    {
      schema: {
        querystring: ListChaptersQuerySchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId, branchId } = request.query;
        const targetBranchId = resolveTargetBranchId(projectId, branchId);
        const chapters = targetBranchId
          ? app.indexingService.chaptersIndex.getChaptersByBranchId(
              projectId,
              targetBranchId,
            )
          : app.indexingService.chaptersIndex.getChaptersByProjectId(projectId);
        return reply.status(200).send(sendSuccess(chapters));
      } catch (error) {
        app.log.error(error, "Failed to list chapters");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // POST /api/v1/chapters (Create)
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateChapterRequestSchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { projectId, name, content, branchId } = request.body;

        const projectPath = resolveProjectPath(app, projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const targetBranchId = resolveTargetBranchId(projectId, branchId);
        if (!targetBranchId) {
          return reply.status(400).send(sendError(Errors.INVALID_REQUEST));
        }

        await ensureBranchCheckedOut(projectPath, targetBranchId);

        const chapter = app.indexingService.chaptersIndex.createChapter({
          projectId,
          branchId: targetBranchId,
          name,
        });

        // Write initial file and commit
        const fileName = `${chapter.id}.json`;
        const filePath = path.join(projectPath, fileName);
        const initialContent = content
          ? typeof content === "string"
            ? content
            : JSON.stringify(content, null, 2)
          : JSON.stringify(defaultSlateContent, null, 2);

        await app.vandcService.scopedSaved(
          filePath,
          initialContent,
          `Create chapter: ${name}`,
          "utf-8",
          projectPath,
        );

        app.indexingService.projectsIndex.touchProject(projectId);

        return reply.status(201).send(sendSuccess(chapter));
      } catch (error) {
        app.log.error(error, "Failed to create chapter");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/chapters/:id (Metadata)
  typedApp.get(
    "/:id",
    {
      schema: {
        params: ChapterParamsSchema,
        querystring: ChapterBranchQuerySchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { branchId } = request.query;
        const found = app.indexingService.chaptersIndex.getChapterWithProjectId(
          id,
          branchId,
        );
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const targetBranchId =
          resolveTargetBranchId(found.projectId, branchId) ?? found.branchId;
        const chapter = app.indexingService.chaptersIndex.getChapterById(
          id,
          targetBranchId,
        );
        if (!chapter) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }
        return reply.status(200).send(sendSuccess(chapter));
      } catch (error) {
        app.log.error(error, "Failed to get chapter");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // PATCH /api/v1/chapters/:id (Rename / Update metadata)
  typedApp.patch(
    "/:id",
    {
      schema: {
        params: ChapterParamsSchema,
        body: UpdateChapterRequestSchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { name, branchId } = request.body;

        const found = app.indexingService.chaptersIndex.getChapterWithProjectId(
          id,
          branchId,
        );
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const targetBranchId =
          resolveTargetBranchId(found.projectId, branchId) ?? found.branchId;
        const updated = app.indexingService.chaptersIndex.updateChapterName(
          id,
          targetBranchId,
          name,
        );
        if (!updated) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }
        app.indexingService.projectsIndex.touchProject(found.projectId);
        return reply.status(200).send(sendSuccess(updated));
      } catch (error) {
        app.log.error(error, "Failed to update chapter");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // DELETE /api/v1/chapters/:id
  typedApp.delete(
    "/:id",
    {
      schema: {
        params: ChapterParamsSchema,
        querystring: ChapterBranchQuerySchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { branchId } = request.query;
        const found = app.indexingService.chaptersIndex.getChapterWithProjectId(
          id,
          branchId,
        );
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const projectPath = resolveProjectPath(app, found.projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const targetBranchId =
          resolveTargetBranchId(found.projectId, branchId) ?? found.branchId;
        await deleteChapterOnBranch(id, targetBranchId, projectPath);
        app.indexingService.projectsIndex.touchProject(found.projectId);
        return reply.status(200).send(sendSuccess({ id, deleted: true }));
      } catch (error) {
        app.log.error(error, "Failed to delete chapter");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/chapters/:id/content
  typedApp.get(
    "/:id/content",
    {
      schema: {
        params: ChapterParamsSchema,
        querystring: ChapterContentQuerySchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { branch, branchId } = request.query;

        const found =
          app.indexingService.chaptersIndex.getChapterWithProjectId(id);
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const projectPath = resolveProjectPath(app, found.projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const targetBranchId =
          resolveTargetBranchId(found.projectId, branchId || branch) ??
          found.branchId;
        const branchChapter = app.indexingService.chaptersIndex.getChapterById(
          id,
          targetBranchId,
        );
        if (!branchChapter) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        await ensureBranchCheckedOut(projectPath, targetBranchId);

        const filePath = path.join(projectPath, `${id}.json`);
        let raw: string;
        try {
          raw = await fs.readFile(filePath, "utf-8");
        } catch {
          raw = JSON.stringify(defaultSlateContent);
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = defaultSlateContent;
        }

        return reply.status(200).send(
          sendSuccess({
            id: branchChapter.id,
            project: found.projectId,
            name: branchChapter.name,
            content: parsed,
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to get chapter content");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // PUT /api/v1/chapters/:id/content (Save content & commit)
  typedApp.put(
    "/:id/content",
    {
      schema: {
        params: ChapterParamsSchema,
        body: SaveChapterRequestSchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { content, message, branch, branchId } = request.body;

        const found =
          app.indexingService.chaptersIndex.getChapterWithProjectId(id);
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const projectPath = resolveProjectPath(app, found.projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }

        const targetBranchId =
          resolveTargetBranchId(found.projectId, branchId || branch) ??
          found.branchId;
        const branchChapter = app.indexingService.chaptersIndex.getChapterById(
          id,
          targetBranchId,
        );
        if (!branchChapter) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        await ensureBranchCheckedOut(projectPath, targetBranchId);

        const fileName = `${id}.json`;
        const filePath = path.join(projectPath, fileName);
        const contentString =
          typeof content === "string"
            ? content
            : JSON.stringify(content, null, 2);

        await app.vandcService.scopedSaved(
          filePath,
          contentString,
          message || `Update chapter: ${branchChapter.name}`,
          "utf-8",
          projectPath,
        );

        app.indexingService.chaptersIndex.touchChapter(id, targetBranchId);
        app.indexingService.projectsIndex.touchProject(found.projectId);

        return reply.status(200).send(
          sendSuccess({
            id,
            saved: true,
            message: "Chapter saved successfully",
          }),
        );
      } catch (error) {
        app.log.error(error, "Failed to save chapter content");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/chapters/:id/diff
  typedApp.get(
    "/:id/diff",
    {
      schema: {
        params: ChapterParamsSchema,
        querystring: ChapterDiffQuerySchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { commitHash } = request.query;

        const found =
          app.indexingService.chaptersIndex.getChapterWithProjectId(id);
        if (!found) {
          return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
        }

        const projectPath = resolveProjectPath(app, found.projectId);
        if (!projectPath) {
          return reply.status(404).send(sendError(Errors.PROJECT_NOT_FOUND));
        }
        const fileName = `${id}.json`;
        const filePath = path.join(projectPath, fileName);
        const diff = await app.vandcService.getCommitDiff(filePath, commitHash);

        return reply.status(200).send(sendSuccess({ diff }));
      } catch (error) {
        app.log.error(error, "Failed to get chapter diff");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // POST /api/v1/chapters/bulk-delete
  typedApp.post(
    "/bulk-delete",
    {
      schema: {
        body: BulkDeleteChapterRequestSchema,
        response: CARResponses,
        tags: ["Chapters"],
      },
    },
    async (request, reply) => {
      try {
        const { ids, branchId } = request.body;
        let count = 0;
        for (const id of ids) {
          const found =
            app.indexingService.chaptersIndex.getChapterWithProjectId(
              id,
              branchId,
            );
          if (found) {
            const targetBranchId =
              resolveTargetBranchId(found.projectId, branchId) ??
              found.branchId;
            const projectPath = resolveProjectPath(app, found.projectId);
            if (projectPath) {
              await deleteChapterOnBranch(id, targetBranchId, projectPath);
            } else {
              app.indexingService.chaptersIndex.deleteChapterFromBranch(
                id,
                targetBranchId,
              );
            }
            app.indexingService.projectsIndex.touchProject(found.projectId);
            count++;
          }
        }
        return reply.status(200).send(sendSuccess({ deletedCount: count }));
      } catch (error) {
        app.log.error(error, "Failed to bulk delete chapters");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );
}
