// W5: alarms reach a human. Operator Telegram forwarder, budget wiring, error alarms, params by name only.
import { describe, it, expect } from 'vitest';
import * as cdk from 'aws-cdk-lib';
import { Annotations, Match, Template } from 'aws-cdk-lib/assertions';
import { BlanketRunStack, type BlanketRunStackProps } from '../lib/blanket-run-stack.js';
import { createForwarder, formatAlert } from '../lib/alert-forwarder.js';

const build = (over: Partial<BlanketRunStackProps> = {}, ctx: Record<string, string> = {}) => {
  const app = new cdk.App({ context: ctx });
  const stack = new BlanketRunStack(app, 'T', { env: { account: '111111111111', region: 'ap-southeast-2' }, repoRoot: '/nonexistent', bundle: false, ...over });
  return { stack, t: Template.fromStack(stack) };
};
const asArray = <T>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);

describe('no budgetEmail: alarms are not silently skipped', () => {
  const { stack, t } = build();
  it('the forwarder Lambda is subscribed to the alerts topic', () => {
    t.hasResourceProperties('AWS::SNS::Subscription', { Protocol: 'lambda', TopicArn: Match.anyValue() });
    t.hasResourceProperties('AWS::Lambda::Function', { Description: 'Blanket Run operator alert forwarder (SNS to Telegram)' });
  });
  it('the budget is still created and publishes to the topic, with a topic policy for Budgets', () => {
    t.hasResourceProperties('AWS::Budgets::Budget', {
      NotificationsWithSubscribers: Match.arrayWith([Match.objectLike({ Subscribers: [Match.objectLike({ SubscriptionType: 'SNS' })] })]),
    });
    t.hasResourceProperties('AWS::SNS::TopicPolicy', {
      PolicyDocument: { Statement: Match.arrayWith([Match.objectLike({ Principal: { Service: 'budgets.amazonaws.com' }, Action: 'sns:Publish' })]) },
    });
  });
  it('no warning that the budget is skipped, and an email subscription is absent', () => {
    expect(Object.keys(t.findResources('AWS::SNS::Subscription', { Properties: { Protocol: 'email' } }))).toHaveLength(0);
    Annotations.fromStack(stack).hasNoWarning('*', Match.stringLikeRegexp('skipped'));
  });
  it('the forwarder reads only the two named SSM parameters and holds no secret value', () => {
    const fn = Object.values(t.findResources('AWS::Lambda::Function')).find((f: any) => f.Properties.Description?.includes('forwarder')) as any;
    expect(fn.Properties.Environment.Variables).toEqual({ OPERATOR_TOKEN_PARAM: '/blanket-run/operator-bot-token', OPERATOR_CHAT_PARAM: '/blanket-run/operator-chat-id' });
    const stmts = Object.entries(t.findResources('AWS::IAM::Policy')).filter(([id]) => id.startsWith('AlertForwarderFn'))
      .flatMap(([, p]: any) => p.Properties.PolicyDocument.Statement as any[]);
    const ssm = stmts.filter((s) => asArray(s.Action).some((a: string) => a.startsWith('ssm:')));
    expect(ssm).toHaveLength(1);
    expect(asArray(ssm[0].Resource)).toHaveLength(2);
    expect(JSON.stringify(t.toJSON())).not.toMatch(/\d{8,10}:[A-Za-z0-9_-]{30,}/); // no bot-token shaped string
  });
  it('the DLQ alarm and Lambda error alarms notify the topic', () => {
    t.hasResourceProperties('AWS::CloudWatch::Alarm', { MetricName: 'ApproximateNumberOfMessagesVisible', AlarmActions: [Match.anyValue()] });
    const errs = Object.values(t.findResources('AWS::CloudWatch::Alarm', { Properties: { MetricName: 'Errors' } })) as any[];
    expect(errs.length).toBeGreaterThanOrEqual(3);
    for (const a of errs) { expect(a.Properties.EvaluationPeriods).toBe(2); expect(a.Properties.AlarmActions).toHaveLength(1); }
  });
});

describe('options', () => {
  it('budgetEmail adds the email subscriber next to the SNS one', () => {
    const { t } = build({ budgetEmail: 'owner@example.com' });
    t.hasResourceProperties('AWS::SNS::Subscription', { Protocol: 'email', Endpoint: 'owner@example.com' });
    t.hasResourceProperties('AWS::Budgets::Budget', {
      NotificationsWithSubscribers: Match.arrayWith([Match.objectLike({ Subscribers: [Match.objectLike({ SubscriptionType: 'EMAIL' }), Match.objectLike({ SubscriptionType: 'SNS' })] })]),
    });
  });
  it('custom parameter names come from props or context', () => {
    const { t } = build({}, { operatorChatParam: '/x/chat', operatorTokenParam: '/x/tok' });
    const fn = Object.values(t.findResources('AWS::Lambda::Function')).find((f: any) => f.Properties.Description?.includes('forwarder')) as any;
    expect(fn.Properties.Environment.Variables).toEqual({ OPERATOR_TOKEN_PARAM: '/x/tok', OPERATOR_CHAT_PARAM: '/x/chat' });
  });
  it('rejects a parameter that is not an SSM name', () => {
    expect(() => build({ operatorChatParam: '123456' })).toThrow(/SSM parameter name/);
  });
  it('operatorAlerts=false and no email: warns that alarms reach nobody, and skips the budget', () => {
    const { stack, t } = build({ operatorAlerts: false });
    Annotations.fromStack(stack).hasWarning('*', Match.stringLikeRegexp('reach nobody'));
    t.resourceCountIs('AWS::Budgets::Budget', 0);
  });
});

describe('forwarder', () => {
  const alarm = JSON.stringify({ AlarmName: 'T-DlqDepthAlarm', NewStateValue: 'ALARM', AlarmDescription: 'messages in the DLQ', NewStateReason: 'Threshold Crossed: 1 > 0' });
  it('formats an alarm with its name, reason and the runbook pointer, and a recovery as OK', () => {
    const a = formatAlert(undefined, alarm);
    expect(a).toContain('T-DlqDepthAlarm');
    expect(a).toContain('Threshold Crossed');
    expect(a).toContain('2 AM runbook');
    expect(formatAlert(undefined, alarm.replace('"ALARM"', '"OK"'))).toMatch(/^Blanket Run OK/);
  });
  it('passes budget text through and caps the length', () => {
    expect(formatAlert('AWS Budgets', 'You exceeded 80% of $20')).toContain('You exceeded 80%');
    expect(formatAlert(undefined, 'x'.repeat(9000)).length).toBeLessThanOrEqual(1500);
  });
  it('sends one Telegram message per record to the chat from SSM', async () => {
    const calls: { url: string; body: any }[] = [];
    const fetchFn = (async (url: string, init: any) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; }) as never;
    await createForwarder({ getParams: async () => ({ token: 'TOK', chatId: '-100' }), fetchFn })({ Records: [{ Sns: { Message: alarm } }, { Sns: { Message: 'budget' } }] });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://api.telegram.org/botTOK/sendMessage');
    expect(calls[0].body.chat_id).toBe('-100');
  });
  it('a Telegram failure throws without the token in the message', async () => {
    const fetchFn = (async () => ({ ok: false, status: 401 })) as never;
    const p = createForwarder({ getParams: async () => ({ token: 'SECRETTOK', chatId: '1' }), fetchFn })({ Records: [{ Sns: { Message: 'x' } }] });
    await expect(p).rejects.toThrow('operator_telegram_401');
    await expect(p).rejects.not.toThrow(/SECRETTOK/);
  });
});
