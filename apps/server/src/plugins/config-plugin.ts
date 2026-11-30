import fp from "fastify-plugin";
import { loadConfig } from "../config.js";

export default fp(async (app) => {
    const config = loadConfig();
    app.decorate("config", config);
});
