import { describe, it, expect, beforeAll } from 'vitest';
import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { BlanketRunStack } from '../lib/blanket-run-stack.js';

const XRAY_ACTIONS = new Set(['xray:PutTraceSegments', 'xray:PutTelemetryRecords']);

let t: Template;
beforeAll(() => {
  const app = new cdk.App();
  const stack = new BlanketRunStack(app, 'Test', {
    env: { account: '111111111111', region: 'ap-southeast-2' },
    repoRoot: '/nonexistent',
    budgetEmail: 'owner@example.com',
    bundle: false,
  });
  t = Template.fromStack(stack);
});

const asArray = <T>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);

describe('BlanketRun stack', () => {
  it('table: streams NEW_AND_OLD_IMAGES, PITR, TTL, on-demand', () => {
    t.hasResourceProperties('AWS::DynamoDB::Table', {
      StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
      PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
      TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true },
      BillingMode: 'PAY_PER_REQUEST',
    });
  });

  it('no IAM policy uses "*" actions or resources, except documented X-Ray actions', () => {
    const policies = t.findResources('AWS::IAM::Policy');
    const roles = t.findResources('AWS::IAM::Role');
    const docs = [
      ...Object.values(policies).map((p: any) => p.Properties.PolicyDocument),
      ...Object.values(roles).flatMap((r: any) => (r.Properties.Policies ?? []).map((p: any) => p.PolicyDocument)),
    ];
    expect(docs.length).toBeGreaterThan(0);
    const offenders: unknown[] = [];
    for (const doc of docs) {
      for (const st of doc.Statement) {
        const actions = asArray(st.Action);
        const resources = asArray(st.Resource ?? []);
        if (actions.some((a: string) => a === '*' || a.endsWith(':*'))) offenders.push(st);
        if (resources.includes('*') && !actions.every((a: string) => XRAY_ACTIONS.has(a))) offenders.push(st);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('bedrock:InvokeModel is scoped to Nova Lite in us-east-1 only', () => {
    const policies = Object.values(t.findResources('AWS::IAM::Policy')) as any[];
    const bedrock = policies
      .flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((s: any) => asArray(s.Action).some((a: string) => a.startsWith('bedrock:')));
    // two readers of messages: the telegram and whatsapp Lambdas, each with the same single-model grant
    expect(bedrock).toHaveLength(2);
    for (const b of bedrock) {
      expect(asArray(b.Action)).toEqual(['bedrock:InvokeModel']);
      expect(JSON.stringify(b.Resource)).toContain(':bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0');
    }
  });

  it('transcribe and polly are granted only to the telegram Lambda', () => {
    const policies = Object.entries(t.findResources('AWS::IAM::Policy')) as [string, any][];
    const holders = policies
      .filter(([, p]) =>
        p.Properties.PolicyDocument.Statement.some((s: any) =>
          asArray(s.Action).some((a: string) => a.startsWith('transcribe:') || a.startsWith('polly:')),
        ),
      )
      .map(([id]) => id);
    expect(holders).toHaveLength(1);
    expect(holders[0]).toMatch(/^TelegramFn/);
  });

  it('voice bucket blocks public access, SSE-S3, 7-day lifecycle', () => {
    t.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }] },
      LifecycleConfiguration: { Rules: Match.arrayWith([Match.objectLike({ ExpirationInDays: 7, Status: 'Enabled' })]) },
    });
  });

  it('DLQ depth alarm exists (> 0)', () => {
    t.hasResourceProperties('AWS::CloudWatch::Alarm', {
      MetricName: 'ApproximateNumberOfMessagesVisible',
      Namespace: 'AWS/SQS',
      Threshold: 0,
      ComparisonOperator: 'GreaterThanThreshold',
    });
  });

  it('Lambdas: 9 x Node 22 arm64 with X-Ray (http, fanout, expiry, sweeper, cold-check, feeds, close-night, telegram, whatsapp)', () => {
    const fns = t.findResources('AWS::Lambda::Function', {
      Properties: { Runtime: 'nodejs22.x', Architectures: ['arm64'], TracingConfig: { Mode: 'Active' } },
    });
    expect(Object.keys(fns)).toHaveLength(9);
  });

  it('whatsapp: public function URL, read-only access to its own four SSM parameters, no Transcribe or Polly', () => {
    const policies = Object.values(t.findResources('AWS::IAM::Policy')) as any[];
    const stmts = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const wa = stmts.find((x: any) => x.Sid === 'ReadWhatsAppSecrets');
    expect(wa).toBeTruthy();
    expect(asArray(wa.Action)).toEqual(['ssm:GetParameter']);
    expect(JSON.stringify(wa.Resource)).toContain('whatsapp-app-secret');
    expect(JSON.stringify(wa.Resource)).toContain('whatsapp-access-token');
    const urls = t.findResources('AWS::Lambda::Url');
    expect(Object.keys(urls).length).toBeGreaterThanOrEqual(2); // telegram + whatsapp
  });

  it('stream mapping: bisect, 3 retries, DLQ, partial batch failures', () => {
    t.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BisectBatchOnFunctionError: true,
      MaximumRetryAttempts: 3,
      FunctionResponseTypes: ['ReportBatchItemFailures'],
      DestinationConfig: { OnFailure: { Destination: Match.anyValue() } },
    });
  });

  it('HTTP API stage throttles 300 rps / burst 600 and has a JWT authorizer', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: { ThrottlingRateLimit: 300, ThrottlingBurstLimit: 600 },
    });
    t.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', { AuthorizerType: 'JWT' });
  });

  it('Cognito: email OTP + four groups', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolTier: 'ESSENTIALS',
      Policies: Match.objectLike({ SignInPolicy: { AllowedFirstAuthFactors: Match.arrayWith(['EMAIL_OTP']) } }),
    });
    for (const g of ['coordinator', 'volunteer', 'shelter', 'point']) {
      t.hasResourceProperties('AWS::Cognito::UserPoolGroup', { GroupName: g });
    }
  });

  it('Scheduler: claims group + hourly cold-check schedule with DLQ', () => {
    t.hasResourceProperties('AWS::Scheduler::ScheduleGroup', { Name: 'claims' });
    t.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: Match.stringLikeRegexp('^cron\\('),
      ScheduleExpressionTimezone: 'Asia/Kolkata',
      Target: Match.objectLike({ DeadLetterConfig: Match.anyValue() }),
    });
  });

  it('AppSync Events: board and vol namespaces', () => {
    t.resourceCountIs('AWS::AppSync::Api', 1);
    t.hasResourceProperties('AWS::AppSync::ChannelNamespace', { Name: 'board' });
    t.hasResourceProperties('AWS::AppSync::ChannelNamespace', { Name: 'vol' });
  });

  it('telegram function URL, budget $20, Amplify app, outputs', () => {
    t.hasResourceProperties('AWS::Lambda::Url', { AuthType: 'NONE' });
    t.hasResourceProperties('AWS::Budgets::Budget', {
      Budget: Match.objectLike({ BudgetLimit: { Amount: 20, Unit: 'USD' } }),
    });
    t.resourceCountIs('AWS::Amplify::App', 1);
    for (const o of ['ApiUrl', 'UserPoolId', 'UserPoolClientId', 'AppSyncEventsUrl', 'TelegramUrl', 'TableName']) {
      t.hasOutput(o, {});
    }
  });

  it('Amplify serves a CSP, nosniff, referrer and permissions headers; Cognito wants 12+ char passwords', () => {
    const app = Object.values(t.findResources('AWS::Amplify::App'))[0]!.Properties as { CustomHeaders: string };
    expect(app.CustomHeaders).toContain("script-src 'self'");
    expect(app.CustomHeaders).toContain('tile.openstreetmap.org');
    expect(app.CustomHeaders).toContain('cognito-idp.ap-southeast-2.amazonaws.com');
    expect(app.CustomHeaders).toContain("frame-ancestors 'none'");
    expect(app.CustomHeaders).toContain('geolocation=(self)');
    expect(app.CustomHeaders).toContain('nosniff');
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      Policies: { PasswordPolicy: Match.objectLike({ MinimumLength: 12, RequireSymbols: true }) },
    });
  });

  it('table: GSI1 and the sparse active-claims GSI2', () => {
    t.hasResourceProperties('AWS::DynamoDB::Table', {
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({ IndexName: 'GSI1', KeySchema: [{ AttributeName: 'GSI1PK', KeyType: 'HASH' }, { AttributeName: 'GSI1SK', KeyType: 'RANGE' }] }),
        Match.objectLike({ IndexName: 'GSI2', KeySchema: [{ AttributeName: 'GSI2PK', KeyType: 'HASH' }, { AttributeName: 'GSI2SK', KeyType: 'RANGE' }] }),
      ]),
    });
  });

  const statementsOf = (prefix: string) =>
    (Object.entries(t.findResources('AWS::IAM::Policy')) as [string, any][])
      .filter(([id]) => id.startsWith(prefix))
      .flatMap(([, p]) => p.Properties.PolicyDocument.Statement as any[]);
  const actionsOf = (prefix: string) => statementsOf(prefix).flatMap((s) => asArray(s.Action) as string[]);

  it('fanout: UpdateItem on the table, claim schedules in group "claims", PassRole on the scheduler role only', () => {
    const acts = actionsOf('FanoutFn');
    expect(acts).toContain('dynamodb:UpdateItem');
    const sched = statementsOf('FanoutFn').find((s) => asArray(s.Action).includes('scheduler:CreateSchedule'));
    expect(asArray(sched.Action).sort()).toEqual(['scheduler:CreateSchedule', 'scheduler:DeleteSchedule', 'scheduler:GetSchedule']);
    expect(JSON.stringify(sched.Resource)).toContain(':schedule/claims/*');
    const pass = statementsOf('FanoutFn').find((s) => asArray(s.Action).includes('iam:PassRole'));
    expect(pass.Condition).toEqual({ StringEquals: { 'iam:PassedToService': 'scheduler.amazonaws.com' } });
    expect(JSON.stringify(pass.Resource)).toContain('SchedulerRole');
    // http no longer creates schedules
    expect(actionsOf('HttpFn').some((a) => a.startsWith('scheduler:') || a === 'iam:PassRole')).toBe(false);
  });

  it('fanout gets the scheduler env; http and fanout read bundled data from DATA_DIR', () => {
    const fns = Object.entries(t.findResources('AWS::Lambda::Function')) as [string, any][];
    const env = (prefix: string) => fns.find(([id]) => id.startsWith(prefix))![1].Properties.Environment.Variables;
    expect(env('FanoutFn')).toMatchObject({ SCHEDULE_GROUP: 'claims', DATA_DIR: '/var/task/data', SCHEDULER_ROLE_ARN: expect.anything() });
    expect(Object.keys(env('FanoutFn'))).toEqual(expect.arrayContaining(['SCHEDULER_TARGET_ARN', 'SCHEDULER_DLQ_ARN']));
    expect(env('HttpFn')).toMatchObject({ DATA_DIR: '/var/task/data' });
  });

  // Transactions are authorised by the per-item actions (Put/Update/Delete/ConditionCheck).
  it('telegram: table access for ChatStore and saveNeed, Transcribe job cleanup', () => {
    const acts = actionsOf('TelegramFn');
    for (const a of ['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:DeleteItem', 'dynamodb:ConditionCheckItem', 'dynamodb:Query']) {
      expect(acts).toContain(a);
    }
    expect(acts).toContain('transcribe:DeleteTranscriptionJob');
  });

  it('rejects inference-profile model ids', () => {
    expect(
      () =>
        new BlanketRunStack(new cdk.App(), 'Bad', {
          repoRoot: '/nonexistent',
          bundle: false,
          bedrockModelId: 'us.amazon.nova-lite-v1:0',
        }),
    ).toThrow(/inference profile/);
  });
});
