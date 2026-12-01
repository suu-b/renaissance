import fp from "fastify-plugin";
import { FastifyInstance } from "fastify";

// Interfaces
import type { VandcService } from "../services/vandc/vandc-service.js";

// Providers
import { GitProvider } from "../services/vandc/providers/git.js";
import { IndexingService } from "../services/index/indexing-service.js";

export default fp(async (app: FastifyInstance) => {
  app.decorate<VandcService>(
    "vandcService",
    new GitProvider(app.config.WORKSPACE_PATH, app.config.GIT_PATH),
  );
  app.decorate("indexingService", new IndexingService(app.db));
});
