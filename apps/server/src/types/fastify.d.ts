import "fastify";
import { DatabaseSync } from "node:sqlite";

import type { VandcService } from "../services/vandc/vandc-service.js";
import type { IndexingService } from "../services/index/indexing-service.js";
import type { Config } from "../config.js";

declare module "fastify" {
  interface FastifyInstance {
    vandcService: VandcService;
    indexingService: IndexingService;
    db: DatabaseSync;
    config: Config;
  }
}
