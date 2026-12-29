export const DISPLAY_LIMITS = {
  projectName: 60,
  projectDescription: 180,
  chapterName: 50,
  branchName: 30,
  workspaceName: 24,
  userName: 24,
  breadcrumb: 24,
  wizardName: 48,
  wizardDescription: 200
} as const;

export function truncateText(
  text: string,
  maxChars: number
): { value: string; truncated: boolean } {
  if (text.length <= maxChars) {
    return { value: text, truncated: false };
  }
  return { value: `${text.slice(0, maxChars).trimEnd()}...`, truncated: true };
}
