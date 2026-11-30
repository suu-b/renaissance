// a consolidated file to contain all the configuration values
// put FFs, paths and other relevant configs here

import envPaths from "env-paths";

function getRequiredEnv(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === "") {
    throw new Error(
      `Configuration Error: Missing required environment variable '${key}'.`,
    );
  }
  return value.trim();
}

export function loadConfig() {
  const paths = envPaths("renaissance");

  return {
    // Turned off for production because we do not need swagger in production bundle.
    // Additionally, in bundle it tries to access some static resources which we would
    // ideally need to copy. Another option could be to externalize swagger but that
    // would need us to put node_modules in distribution we don't want.
    // for development, turn `true`
    ENABLE_SWAGGER: false,

    USER_DATA_PATH: getRequiredEnv("USER_RENAISSANCE_DATA_PATH"),
    WORKSPACE_PATH: getRequiredEnv("USER_RENAISSANCE_TMP_WS_DIR_PATH"),
    USER_PROFILE_PATH: getRequiredEnv("USER_RENAISSANCE_PROFILE_PATH"),
    INSTALL_PATH: getRequiredEnv("RENAISSANCE_INSTALL_PATH"),
    RUNTIME_PATH: getRequiredEnv("RENAISSANCE_RUNTIME_PATH"),
    GIT_PATH: getRequiredEnv("RENAISSANCE_GIT_PATH"),
    SQLITE_PATH: getRequiredEnv("RENAISSANCE_SQLITE_PATH"),
    LOG_PATH: paths.log,
  };
}

const config = loadConfig();

export type Config = ReturnType<typeof loadConfig>;
export default config;
