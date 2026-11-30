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
    BulkDeleteChapterRequestSchema
} from "@renaissance/shared";

import {
    ListChaptersQuerySchema,
    ChapterParamsSchema,
    ChapterContentQuerySchema,
    ChapterDiffQuerySchema
} from "./types.js";

const defaultSlateContent = [
    {
        type: "paragraph",
        children: [{ text: "" }]
    }
];

export async function chapterRouter(app: FastifyInstance) {
    const typedApp = app.withTypeProvider<ZodTypeProvider>();

    const ensureBranchCheckedOut = async (projectId: string, branchNameOrId?: string) => {
        if (!branchNameOrId) return;
        const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);
        let branchName = branchNameOrId;
        const branchObj = app.indexService.getBranchById(branchNameOrId);
        if (branchObj) branchName = branchObj.branchName;
        try {
            await app.vandcService.changeBranch(branchName, projectPath);
        } catch (err) {
            app.log.warn(err, `Failed to checkout branch ${branchName}`);
        }
    };

    // GET /api/v1/chapters?projectId=...
    typedApp.get("/", {
        schema: {
            querystring: ListChaptersQuerySchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { projectId } = request.query;
            const chapters = app.indexService.getChaptersByProjectId(projectId);
            return reply.status(200).send(sendSuccess(chapters));
        } catch (error) {
            app.log.error(error, "Failed to list chapters");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // POST /api/v1/chapters (Create)
    typedApp.post("/", {
        schema: {
            body: CreateChapterRequestSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { name, content, branchId } = request.body;
            const projectId = (request.body.projectId || request.body.project)!;

            const projectPath = path.join(app.config.WORKSPACE_PATH, projectId);
            await ensureBranchCheckedOut(projectId, branchId);

            const chapterId = app.indexService.createChapter({
                projectId,
                name
            });

            // Write initial file and commit
            const fileName = `${chapterId}.json`;
            const filePath = path.join(projectPath, fileName);
            const initialContent = content ? (typeof content === "string" ? content : JSON.stringify(content, null, 2)) : JSON.stringify(defaultSlateContent, null, 2);

            await app.vandcService.scopedSaved(filePath, initialContent, `Create chapter: ${name}`, "utf-8", projectPath);

            const chapter = app.indexService.getChapterById(chapterId);
            return reply.status(201).send(sendSuccess(chapter));
        } catch (error) {
            app.log.error(error, "Failed to create chapter");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // GET /api/v1/chapters/:id (Metadata)
    typedApp.get("/:id", {
        schema: {
            params: ChapterParamsSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }
            return reply.status(200).send(sendSuccess(chapter));
        } catch (error) {
            app.log.error(error, "Failed to get chapter");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // PATCH /api/v1/chapters/:id (Rename / Update metadata)
    typedApp.patch("/:id", {
        schema: {
            params: ChapterParamsSchema,
            body: UpdateChapterRequestSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const { name } = request.body;
            if (!name) {
                return reply.status(400).send(sendError(Errors.INVALID_REQUEST));
            }

            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }

            app.indexService.updateChapter(id, name);
            const updated = app.indexService.getChapterById(id);
            return reply.status(200).send(sendSuccess(updated));
        } catch (error) {
            app.log.error(error, "Failed to update chapter");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // DELETE /api/v1/chapters/:id
    typedApp.delete("/:id", {
        schema: {
            params: ChapterParamsSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }

            const projectPath = path.join(app.config.WORKSPACE_PATH, chapter.project);
            const fileName = `${id}.json`;
            const filePath = path.join(projectPath, fileName);

            try {
                await fs.unlink(filePath);
                await app.vandcService.deleteFile(filePath, projectPath);
            } catch (err) {
                app.log.warn(err, `File deletion or commit failed for ${fileName}`);
            }

            app.indexService.deleteChapter(id);
            return reply.status(200).send(sendSuccess({ id, deleted: true }));
        } catch (error) {
            app.log.error(error, "Failed to delete chapter");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // GET /api/v1/chapters/:id/content
    typedApp.get("/:id/content", {
        schema: {
            params: ChapterParamsSchema,
            querystring: ChapterContentQuerySchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const { branch } = request.query;

            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }

            const projectPath = path.join(app.config.WORKSPACE_PATH, chapter.project);
            await ensureBranchCheckedOut(chapter.project, branch);

            const filePath = path.join(projectPath, `${id}.json`);
            let raw: string;
            try {
                raw = await fs.readFile(filePath, "utf-8");
            } catch {
                raw = JSON.stringify(defaultSlateContent);
            }

            let parsed: any;
            try {
                parsed = JSON.parse(raw);
            } catch {
                parsed = defaultSlateContent;
            }

            return reply.status(200).send(sendSuccess({
                id: chapter.id,
                project: chapter.project,
                name: chapter.name,
                content: parsed
            }));
        } catch (error) {
            app.log.error(error, "Failed to get chapter content");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // PUT /api/v1/chapters/:id/content (Save content & commit)
    typedApp.put("/:id/content", {
        schema: {
            params: ChapterParamsSchema,
            body: SaveChapterRequestSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const { content, message, branch, branchId } = request.body;

            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }

            const projectPath = path.join(app.config.WORKSPACE_PATH, chapter.project);
            await ensureBranchCheckedOut(chapter.project, branch || branchId);

            const fileName = `${id}.json`;
            const filePath = path.join(projectPath, fileName);
            const contentString = typeof content === "string" ? content : JSON.stringify(content, null, 2);

            await app.vandcService.scopedSaved(filePath, contentString, message || `Update chapter: ${chapter.name}`, "utf-8", projectPath);

            return reply.status(200).send(sendSuccess({
                id,
                saved: true,
                message: "Chapter saved successfully"
            }));
        } catch (error) {
            app.log.error(error, "Failed to save chapter content");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // GET /api/v1/chapters/:id/diff
    typedApp.get("/:id/diff", {
        schema: {
            params: ChapterParamsSchema,
            querystring: ChapterDiffQuerySchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { id } = request.params;
            const { commitHash } = request.query;

            const chapter = app.indexService.getChapterById(id);
            if (!chapter) {
                return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
            }

            const projectPath = path.join(app.config.WORKSPACE_PATH, chapter.project);
            const fileName = `${id}.json`;
            const filePath = path.join(projectPath, fileName);
            const diff = await app.vandcService.getCommitDiff(filePath, commitHash);

            return reply.status(200).send(sendSuccess({ diff }));
        } catch (error) {
            app.log.error(error, "Failed to get chapter diff");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });

    // POST /api/v1/chapters/bulk-delete
    typedApp.post("/bulk-delete", {
        schema: {
            body: BulkDeleteChapterRequestSchema,
            response: CARResponses,
            tags: ["Chapters"]
        }
    }, async (request, reply) => {
        try {
            const { ids } = request.body;
            let count = 0;
            for (const id of ids) {
                const chapter = app.indexService.getChapterById(id);
                if (chapter) {
                    const projectPath = path.join(app.config.WORKSPACE_PATH, chapter.project);
                    const fileName = `${id}.json`;
                    const filePath = path.join(projectPath, fileName);
                    try {
                        await fs.unlink(filePath);
                        await app.vandcService.deleteFile(filePath, projectPath);
                    } catch (err) {
                        app.log.warn(err, `Failed to remove file ${fileName}`);
                    }
                    app.indexService.deleteChapter(id);
                    count++;
                }
            }
            return reply.status(200).send(sendSuccess({ deletedCount: count }));
        } catch (error) {
            app.log.error(error, "Failed to bulk delete chapters");
            return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
        }
    });
}
