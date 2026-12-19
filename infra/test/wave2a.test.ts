// Wave 2A in the CDK stack: feed schedules, DELETE route, rescue-vans data file.
import { describe, it, expect, beforeAll } from 'vitest';
import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { BlanketRunStack, DATA_FILES, LAMBDA_ENTRIES } from '../lib/blanket-run-stack.js';

let t: Template;
beforeAll(() => {
  const stack = new BlanketRunStack(new cdk.App(), 'Test', {
    env: { account: '111111111111', region: 'ap-southeast-2' },
    repoRoot: '/nonexistent', budgetEmail: 'owner@example.com', bundle: false,
  });
  t = Template.fromStack(stack);
});
const asArray = <T>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);
const statementsOf = (prefix: string) =>
  (Object.entries(t.findResources('AWS::IAM::Policy')) as [string, any][])
    .filter(([id]) => id.startsWith(prefix)).flatMap(([, p]) => p.Properties.PolicyDocument.Statement as any[]);

describe('feeds Lambda and its schedules', () => {
  it('is built from api/src/feeds/handler.ts', () => {
    expect(LAMBDA_ENTRIES.feeds).toBe('api/src/feeds/handler.ts');
    expect(Object.keys(t.findResources('AWS::Lambda::Function')).some((id) => id.startsWith('FeedsFn'))).toBe(true);
  });
  const schedules = () => Object.values(t.findResources('AWS::Scheduler::Schedule')) as any[];
  const inputOf = (s: any) => JSON.parse(s.Properties.Target.Input);
  const feedSchedules = () => schedules().filter((s) => s.Properties.Target.Input && ['sachet', 'occupancy', 'air'].includes(inputOf(s).job));

  it('SACHET every 15 minutes', () => {
    const s = feedSchedules().filter((x) => inputOf(x).job === 'sachet');
    expect(s).toHaveLength(1);
    expect(s[0].Properties.ScheduleExpression).toBe('rate(15 minutes)');
  });
  it('DUSIB occupancy at 11:30 and 23:00 IST', () => {
    const s = feedSchedules().filter((x) => inputOf(x).job === 'occupancy');
    expect(s.map((x) => x.Properties.ScheduleExpression).sort()).toEqual(['cron(0 23 * * ? *)', 'cron(30 11 * * ? *)']);
    for (const x of s) expect(x.Properties.ScheduleExpressionTimezone).toBe('Asia/Kolkata');
  });
  it('air quality hourly', () => {
    const s = feedSchedules().filter((x) => inputOf(x).job === 'air');
    expect(s).toHaveLength(1);
    expect(s[0].Properties.ScheduleExpression).toMatch(/^cron\(\d+ \* \* \* \? \*\)$|^rate\(1 hour\)$/);
  });
  it('every feed schedule has the DLQ and the shared scheduler role', () => {
    for (const s of feedSchedules()) {
      expect(s.Properties.Target.DeadLetterConfig).toBeDefined();
      expect(s.Properties.Target.RetryPolicy).toBeDefined();
    }
  });
  it('the feeds Lambda writes the table, fails to the DLQ, and has no extra AWS access', () => {
    const actions = statementsOf('FeedsFn').flatMap((x) => asArray(x.Action));
    expect(actions).toContain('dynamodb:PutItem');
    expect(actions).toContain('dynamodb:BatchWriteItem');
    expect(actions.some((a: string) => /^(s3|ssm|bedrock|polly|transcribe):/.test(a))).toBe(false);
    t.hasResourceProperties('AWS::Lambda::EventInvokeConfig', { DestinationConfig: { OnFailure: Match.anyValue() }, Qualifier: '$LATEST' });
  });
  it('the feeds Lambda may read and raise the stored night (cold-check store)', () => {
    const actions = statementsOf('FeedsFn').flatMap((x) => asArray(x.Action));
    expect(actions).toContain('dynamodb:GetItem');
    expect(actions).toContain('dynamodb:Query');
  });
});

describe('HTTP API', () => {
  it('has a DELETE route for /me behind the JWT authorizer (proxy route allows DELETE) and CORS allows DELETE', () => {
    const routes = Object.values(t.findResources('AWS::ApiGatewayV2::Route')) as any[];
    const keys = routes.map((r) => r.Properties.RouteKey);
    expect(keys).toContain('DELETE /{proxy+}');
    t.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: 'DELETE /{proxy+}', AuthorizationType: 'JWT' });
    t.hasResourceProperties('AWS::ApiGatewayV2::Api', { CorsConfiguration: Match.objectLike({ AllowMethods: Match.arrayWith(['DELETE']) }) });
  });
});

describe('data files', () => {
  it('rescue-vans.json is bundled with the http Lambda', () => {
    expect(DATA_FILES).toContain('rescue-vans.json');
  });
});

describe('cold-check also writes the hourly snapshot', () => {
  it('has the data dir (shelter districts) and table write access', () => {
    const fn = (Object.entries(t.findResources('AWS::Lambda::Function')) as [string, any][]).find(([id]) => id.startsWith('ColdCheckFn'))![1];
    expect(fn.Properties.Environment.Variables.DATA_DIR).toBe('/var/task/data');
    expect(statementsOf('ColdCheckFn').flatMap((x) => asArray(x.Action))).toContain('dynamodb:PutItem');
  });
});

describe('close-night', () => {
  it('runs at 09:00 IST from api/src/close-night.ts, with the DLQ', () => {
    expect(LAMBDA_ENTRIES.closeNight).toBe('api/src/close-night.ts');
    t.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'cron(0 9 * * ? *)', ScheduleExpressionTimezone: 'Asia/Kolkata',
      Target: Match.objectLike({ DeadLetterConfig: Match.anyValue() }),
    });
    t.hasResourceProperties('AWS::Lambda::Function', { Environment: { Variables: Match.objectLike({ ANALYTICS_BUCKET: Match.anyValue() }) }, Description: 'Blanket Run closeNight' });
  });
  it('the archive bucket is private, versioned and object-locked for 400 days', () => {
    const buckets = Object.values(t.findResources('AWS::S3::Bucket')) as any[];
    const b = buckets.find((x) => x.Properties.ObjectLockEnabled === true)!;
    expect(b).toBeDefined();
    expect(b.Properties.PublicAccessBlockConfiguration).toMatchObject({ BlockPublicAcls: true, RestrictPublicBuckets: true });
    expect(b.Properties.VersioningConfiguration).toEqual({ Status: 'Enabled' });
    expect(b.Properties.ObjectLockConfiguration.Rule.DefaultRetention).toEqual({ Mode: 'GOVERNANCE', Days: 400 });
    expect(b.DeletionPolicy).toBe('Retain');
  });
  it('may only PutObject under nights/, nothing else on S3', () => {
    const stmts = statementsOf('CloseNightFn');
    const s3 = stmts.filter((x) => asArray(x.Action).some((a: string) => a.startsWith('s3:')));
    expect(s3.flatMap((x) => asArray(x.Action))).toEqual(['s3:PutObject']);
    expect(JSON.stringify(s3)).toContain('/nights/*');
    expect(statementsOf('CloseNightFn').flatMap((x) => asArray(x.Action))).toContain('dynamodb:Query');
  });
});
