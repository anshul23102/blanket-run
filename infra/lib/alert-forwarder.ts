// Forwards the AlertsTopic (DLQ alarm, budget alert) to an operator's Telegram chat.
// The bot token and chat id are read from SSM parameter NAMES given in env (never in code).
// Nothing personal passes through here: alarm names, queue depth and budget amounts only.
import { GetParametersCommand, SSMClient } from '@aws-sdk/client-ssm';

export interface ForwarderDeps {
  getParams(): Promise<{ token: string; chatId: string }>;
  fetchFn?: typeof fetch;
}

/** One short plain-text message from an SNS message body (CloudWatch alarm JSON, or budget text). */
export function formatAlert(subject: string | undefined, message: string): string {
  let text: string;
  try {
    const m = JSON.parse(message) as Record<string, unknown>;
    if (typeof m.AlarmName === 'string') {
      const state = String(m.NewStateValue ?? '');
      const head = state === 'OK' ? 'OK: ठीक हो गया (recovered)' : state === 'ALARM' ? 'ALARM: ध्यान दें (action needed)' : `ALARM state ${state}`;
      text = [`Blanket Run ${head}`, m.AlarmName, m.AlarmDescription, m.NewStateReason].filter((x) => typeof x === 'string' && x).join('\n');
      if (state === 'ALARM') text += '\nSee docs/ADMIN-ONBOARDING.md, section "2 AM runbook". Failed redirects wait in the DLQ for 14 days.';
    } else {
      text = `Blanket Run alert\n${message}`;
    }
  } catch {
    text = `Blanket Run alert${subject ? `: ${subject}` : ''}\n${message}`;
  }
  return text.slice(0, 1500); // Telegram allows 4096; keep it short for a phone lock screen
}

export function createForwarder(deps: ForwarderDeps) {
  return async (event: { Records?: { Sns?: { Subject?: string; Message?: string } }[] }) => {
    const { token, chatId } = await deps.getParams();
    const f = deps.fetchFn ?? fetch;
    for (const rec of event.Records ?? []) {
      const text = formatAlert(rec.Sns?.Subject, rec.Sns?.Message ?? '');
      const r = await f(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      });
      // Status only: the URL holds the token, so never log or rethrow it.
      if (!r.ok) throw new Error(`operator_telegram_${r.status}`);
    }
  };
}

let cached: { token: string; chatId: string } | undefined;
async function ssmParams() {
  if (cached) return cached;
  const tokenName = process.env.OPERATOR_TOKEN_PARAM;
  const chatName = process.env.OPERATOR_CHAT_PARAM;
  if (!tokenName || !chatName) throw new Error('operator_params_not_configured');
  const out = await new SSMClient({}).send(new GetParametersCommand({ Names: [tokenName, chatName], WithDecryption: true }));
  const token = out.Parameters?.find((p) => p.Name === tokenName)?.Value;
  const chatId = out.Parameters?.find((p) => p.Name === chatName)?.Value;
  if (!token || !chatId) throw new Error('operator_params_missing_in_ssm'); // owner has not created them yet
  cached = { token, chatId };
  return cached;
}

export const handler = createForwarder({ getParams: ssmParams });
