const getRenaissanceBaseURL = 'http://get-renaissance.netlify.app';
let serverUrl: string | null = null;

async function initializeServerUrl(): Promise<string | null> {
  const port: number | null = await window.api.getServerPort();
  serverUrl = port ? `http://127.0.0.1:${port}` : null;
  return serverUrl;
}

await initializeServerUrl();
export { initializeServerUrl };
export const config = {
  GET_RENAISSANCE_URL: getRenaissanceBaseURL,
  GET_RENAISSANCE_JOIN_URL: `${getRenaissanceBaseURL}/join`,
  GET_RENAISSANCE_FEEDBACK_URL: `${getRenaissanceBaseURL}/feedback`,
  get serverUrl() {
    return serverUrl;
  },
  ENABLE_NAVIGATION: false
};
