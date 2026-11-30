import "fastify";
import { DatabaseSync } from "node:sqlite";

import type { VandcService } from "../services/vandc/vandc-service.js";
import type { IndexService } from "../services/index-service.js";
import type { Config } from "../config.js";

declare module "fastify" {
    interface FastifyInstance {
        vandcService: VandcService;
        indexService: IndexService;
        db: DatabaseSync;
        config: Config;
    }
}
