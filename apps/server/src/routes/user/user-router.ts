import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { randomUUID } from "node:crypto";
import {
  CARResponses,
  sendSuccess,
  sendError,
  Errors,
} from "@renaissance/shared";
import { resolveCurrentUser } from "../../utils/resolveCurrentUser.js";
import {
  CreateUserSchema,
  UpdateUserSchema,
  UserParamsSchema,
} from "./types.js";

export async function userRouter(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // POST /api/v1/user (Create user / guest)
  typedApp.post(
    "/",
    {
      schema: {
        body: CreateUserSchema,
        response: CARResponses,
        tags: ["User"],
      },
    },
    async (request, reply) => {
      try {
        const body = request.body || {};
        const userId = body.id || randomUUID();
        const displayName =
          body.displayName || body.name || (body.is_guest ? "Guest" : "Author");
        const user = app.indexingService.usersIndex.ensureUser({
          id: userId,
          displayName,
        });
        return reply.status(201).send(sendSuccess(user));
      } catch (error) {
        app.log.error(error, "Failed to create user");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/user or /api/v1/users (Get current user / self)
  typedApp.get(
    "/",
    {
      schema: {
        response: CARResponses,
        tags: ["User"],
      },
    },
    async (_request, reply) => {
      try {
        const user = resolveCurrentUser(app);
        return reply.status(200).send(sendSuccess(user));
      } catch (error) {
        app.log.error(error, "Failed to get user");
        return reply.status(500).send(sendError(Errors.USER_GET_FAILED));
      }
    },
  );

  // GET /api/v1/user/all or /api/v1/users/all (Get all users in local DB)
  typedApp.get(
    "/all",
    {
      schema: {
        response: CARResponses,
        tags: ["User"],
      },
    },
    async (_request, reply) => {
      try {
        const users = app.indexingService.usersIndex.getAllUsers();
        return reply.status(200).send(sendSuccess(users));
      } catch (error) {
        app.log.error(error, "Failed to get all users");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );

  // GET /api/v1/user/:id (Get specific user by ID)
  typedApp.get(
    "/:id",
    {
      schema: {
        params: UserParamsSchema,
        response: CARResponses,
        tags: ["User"],
      },
    },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const user = app.indexingService.usersIndex.getUserById(id);
        if (!user) {
          return reply.status(404).send(sendError(Errors.USER_NOT_FOUND));
        }
        return reply.status(200).send(sendSuccess(user));
      } catch (error) {
        app.log.error(error, "Failed to get user by id");
        return reply.status(500).send(sendError(Errors.USER_GET_FAILED));
      }
    },
  );

  // PATCH /api/v1/user
  typedApp.patch(
    "/",
    {
      schema: {
        body: UpdateUserSchema,
        response: CARResponses,
        tags: ["User"],
      },
    },
    async (request, reply) => {
      try {
        const user = resolveCurrentUser(app);
        const { displayName } = request.body;
        const updated = app.indexingService.usersIndex.updateUserDisplayName(
          user.id,
          displayName,
        );
        return reply.status(200).send(sendSuccess(updated));
      } catch (error) {
        app.log.error(error, "Failed to update user");
        return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
      }
    },
  );
}
