export const REPO_URL = 'https://github.com/ismailmnifl/defense-radar';

/** Pre-filled GitHub issue form for a data correction. */
export function correctionIssueUrl(subject: string): string {
  const params = new URLSearchParams({
    template: 'data-correction.yml',
    title: `[Data] ${subject}`,
  });
  return `${REPO_URL}/issues/new?${params.toString()}`;
}
