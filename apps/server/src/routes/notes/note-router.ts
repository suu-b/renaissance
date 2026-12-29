import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import {
  CARResponses,
  CreateNoteRequestSchema,
  Errors,
  sendError,
  sendSuccess,
} from "@renaissance/shared";
import { resolveCurrentUser } from "../../utils/resolveCurrentUser.js";
import { NoteParamsSchema, NoteQuerySchema } from "./types.js";

export async function noteRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  const resolveUserId = (queryUserId?: string): string => {
    return queryUserId || resolveCurrentUser(app).id;
  };

  // GET /api/v1/notes
  typedApp.get(
    "/",
    {
      schema: {
        querystring: NoteQuerySchema,
        response: CARResponses,
        tags: ["Notes"],
      },
    },
    async (request, reply) => {
      try {
        const userId = resolveUserId(request.query.user_id);
        const { workspaceId } = request.query;
        const notes = app.indexingService.notesIndex.getNotesByWorkspaceAndUser(
          workspaceId,
          userId,
        );
        return reply.status(200).send(sendSuccess({ notes }));
      } catch (error) {
        app.log.error(error, "Failed to fetch notes");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // POST /api/v1/notes
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateNoteRequestSchema,
        response: CARResponses,
        tags: ["Notes"],
      },
    },
    async (request, reply) => {
      try {
        const user = resolveCurrentUser(app);
        const { workspaceId, title, content, color } = request.body;
        const note = app.indexingService.notesIndex.createNote({
          userId: user.id,
          workspaceId,
          title,
          content,
          color,
        });
        return reply.status(201).send(sendSuccess(note));
      } catch (error) {
        app.log.error(error, "Failed to create note");
        return reply.status(500).send(sendError(Errors.NOTE_CREATE_FAILED));
      }
    },
  );

  // DELETE /api/v1/notes/:id
  typedApp.delete(
    "/:id",
    {
      schema: {
        params: NoteParamsSchema,
        response: CARResponses,
        tags: ["Notes"],
      },
    },
    async (request, reply) => {
      try {
        const user = resolveCurrentUser(app);
        const { id } = request.params;
        const deleted = app.indexingService.notesIndex.deleteNoteByIdAndUserId(
          id,
          user.id,
        );
        if (!deleted) {
          return reply.status(404).send(sendError(Errors.NOTE_NOT_FOUND));
        }
        return reply.status(200).send(sendSuccess({ id, deleted: true }));
      } catch (error) {
        app.log.error(error, "Failed to delete note");
        return reply.status(500).send(sendError(Errors.NOTE_DELETE_FAILED));
      }
    },
  );
}
