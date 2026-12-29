import evidence from './inventory-evidence.json';

export type MorningReportEnv = {
  RESEND_API_KEY?: string;
  MORNING_REPORT_FROM?: string;
  MORNING_REPORT_RECIPIENTS?: string;
};

const dayMs = 24 * 60 * 60 * 1000;
const subject = 'StarmyWatch morning report | Inventory app';
const emailAddress = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

export function morningReport(behaviorPassed: boolean) {
  const { benchmark, checks, commit, finding, pullRequest, recordedAt } = evidence;
  const sections = [
    ['Issue', `StarmyWatch flagged a nested loop in ${finding.file}:${finding.line}. The original lookup scanned the requested SKU list for each inventory item.`],
    ['Fix', 'Tirion replaced repeated scans with a map of SKU counts. The patch preserves inventory order, duplicate SKU matches, and the original item references.'],
    ['Verification', `TypeScript: ${checks.typecheck}. Pricing: ${checks.pricingTest}. Matching behavior: ${checks.matchingBehavior}. Hosted inventory check: ${behaviorPassed ? 'passed' : 'failed'}.`],
    ['Recorded benchmark', `${benchmark.baselineMs.toFixed(2)} ms before → ${benchmark.candidateMs.toFixed(2)} ms after on ${benchmark.items.toLocaleString('en-US')} fixture items. Median lookup time fell ${benchmark.improvementPercent.toFixed(1)}%, exceeding the ${benchmark.minimumImprovementPercent}% local threshold.`],
    ['Review', `Commit ${commit.slice(0, 7)} was published for review in PR #4. ${pullRequest}`],
  ];
  const escape = (text: string) => text.replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
  const date = `Run recorded: ${recordedAt}`;

  return {
    subject,
    text: [date, ...sections.map(([title, body]) => `${title}\n${body}`)].join('\n\n'),
    html: `<h1>${escape(subject)}</h1><p>${escape(date)}</p>${sections.map(([title, body]) =>
      `<h2>${escape(title)}</h2><p>${escape(body)}</p>`).join('')}`,
  };
}

export async function deliverMorningReport(env: MorningReportEnv, scheduledTime: number, behaviorPassed: boolean) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.MORNING_REPORT_FROM?.trim();
  const recipients = [...new Set(env.MORNING_REPORT_RECIPIENTS?.split(',').map(value => value.trim()).filter(Boolean))];
  if (!apiKey || !from || recipients.length === 0) return 'delivery not configured';

  const age = scheduledTime - Date.parse(evidence.recordedAt);
  if (!Number.isFinite(age) || age < 0 || age >= dayMs) return 'no new recorded run';
  if (!emailAddress.test(from) || recipients.length > 50 || recipients.some(address => !emailAddress.test(address))) {
    throw new Error('Morning report sender or recipient configuration is invalid.');
  }

  const report = morningReport(behaviorPassed);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `StarmyWatch <${from}>`,
      bcc: recipients,
      subject: report.subject,
      text: report.text,
      html: report.html,
    }),
  });
  if (!response.ok) {
    const errorText = (await response.text()).slice(0, 500);
    throw new Error(`Resend API returned ${response.status}: ${errorText}`);
  }
  const result = await response.json() as { id?: string };
  return `sent ${result.id ?? 'accepted by Resend'}`;
}
