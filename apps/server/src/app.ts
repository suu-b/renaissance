import Fastify from "fastify";
import cors from "@fastify/cors";

import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from "fastify-type-provider-zod";
import { Errors, sendError } from "@renaissance/shared";

import { loadConfig } from "./config.js";
import { router } from "./routes/router.js";
import servicesPlugin from "./plugins/services-plugin.js";
import configPlugin from "./plugins/config-plugin.js";
import sqlitePlugin from "./plugins/sqlite-plugin.js";
import MigrationRunner from "./db/migrationRunner.js";

export async function buildApp() {
  const config = loadConfig();
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || "debug",
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
  });

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const firstIssue = error.validation[0];
      const fieldPath = firstIssue?.instancePath
        ? firstIssue.instancePath.replace(/^\//, "").replace(/\//g, ".")
        : "";
      const detail = firstIssue?.message
        ? fieldPath
          ? `${fieldPath}: ${firstIssue.message}`
          : firstIssue.message
        : Errors.INVALID_REQUEST.message;

      return reply.status(400).send(
        sendError({
          code: Errors.INVALID_REQUEST.code,
          message: detail,
        }),
      );
    }

    if (isResponseSerializationError(error)) {
      request.log.error(error, "Response serialization failed");
      return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
    }

    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode === 404) {
      return reply.status(404).send(sendError(Errors.RESOURCE_NOT_FOUND));
    }

    if (statusCode >= 400 && statusCode < 500) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : Errors.INVALID_REQUEST.message;
      return reply.status(statusCode).send(
        sendError({
          code: Errors.INVALID_REQUEST.code,
          message,
        }),
      );
    }

    request.log.error(error, "Unhandled server error");
    return reply.status(500).send(sendError(Errors.INTERNAL_SERVER_ERROR));
  });

  if (config.ENABLE_SWAGGER) {
    const swagger = (await import("@fastify/swagger")).default;
    const swaggerUi = (await import("@fastify/swagger-ui")).default;

    app.register(swagger, {
      openapi: {
        info: {
          title: "Renaissance local server",
          description: "Local Node process to serve Renaissance Desktop client",
          version: "1.0.0",
        },
      },
    });
    app.register(swaggerUi, {
      routePrefix: "/docs",
    });
  }
  app.register(cors, {
    origin: "*",
    credentials: true,
  });

  app.register(configPlugin);
  app.register(sqlitePlugin);
  app.register(servicesPlugin);

  app.register(router, { prefix: "/api/v1" });

  app.get("/health", async (request, reply) => {
    return reply.code(200).send({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/migrate", async (request, reply) => {
    const migrationRunner = new MigrationRunner(app.db);
    migrationRunner.run();

    return reply.code(200).send({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}
