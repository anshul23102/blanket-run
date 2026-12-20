// Wave 1A (security and scale) in the CDK stack.
import { describe, it, expect, beforeAll } from 'vitest';
import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { BlanketRunStack } from '../lib/blanket-run-stack.js';

let t: Template;
beforeAll(() => {
  const stack = new BlanketRunStack(new cdk.App(), 'Test', {
    env: { account: '111111111111', region: 'ap-southeast-2' },
    repoRoot: '/nonexistent', budgetEmail: 'owner@example.com', bundle: false,
  });
  t = Template.fromStack(stack);
});
const asArray = <T>(v: T | T[]): T[] => (Array.isArray(v) ? v : [v]);
const fnEnv = (prefix: string) =>
  ((Object.entries(t.findResources('AWS::Lambda::Function')) as [string, any][]).find(([id]) => id.startsWith(prefix))![1].Properties.Environment.Variables);
const statementsOf = (prefix: string) =>
  (Object.entries(t.findResources('AWS::IAM::Policy')) as [string, any][])
    .filter(([id]) => id.startsWith(prefix)).flatMap(([, p]) => p.Properties.PolicyDocument.Statement as any[]);

describe('Cognito', () => {
  it('self sign-up is off (admin-create only)', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', { AdminCreateUserConfig: { AllowAdminCreateUserOnly: true } });
  });
  it('has shelterId and pointId custom attributes', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      Schema: Match.arrayWith([
        Match.objectLike({ Name: 'shelterId', AttributeDataType: 'String', Mutable: true }),
        Match.objectLike({ Name: 'pointId', AttributeDataType: 'String', Mutable: true }),
      ]),
    });
  });
  it('the app client can read the custom attributes (they reach the ID token) but never write them', () => {
    t.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      ReadAttributes: ['custom:pointId', 'custom:shelterId', 'email'],
      WriteAttributes: ['email'],
    });
  });
});

describe('table and throttles', () => {
  it('table has deletion protection', () => {
    t.hasResourceProperties('AWS::DynamoDB::Table', { DeletionProtectionEnabled: true });
  });
  it('stage throttle 300/600', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', { DefaultRouteSettings: Match.objectLike({ ThrottlingRateLimit: 300, ThrottlingBurstLimit: 600 }) });
  });
  it('route-level throttles: claims 100/300, board 20/50, token lookup 5/10, night 20/50, runs 150/300, shelter view 40/80, needs 30/60, feeds 20/40', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      RouteSettings: {
        'POST /claims': { ThrottlingRateLimit: 100, ThrottlingBurstLimit: 300 },
        'GET /board': { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 50 },
        'GET /tokens/{code}': { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 10 },
        'GET /night': { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 50 },
        'GET /runs': { ThrottlingRateLimit: 150, ThrottlingBurstLimit: 300 },
        'GET /shelters/{id}/view': { ThrottlingRateLimit: 40, ThrottlingBurstLimit: 80 },
        'POST /needs': { ThrottlingRateLimit: 30, ThrottlingBurstLimit: 60 },
        'GET /feeds/current': { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 40 },
      },
    });
  });
  it('POST /claims and GET /board are explicit routes behind the JWT authorizer', () => {
    for (const key of ['POST /claims', 'GET /board']) {
      t.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: key, AuthorizationType: 'JWT' });
    }
    t.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: 'GET /tokens/{code}', AuthorizationType: 'NONE' });
  });
});

describe('sweeper', () => {
  it('a sweeper Lambda runs on a 5-minute schedule with the DLQ', () => {
    t.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'rate(5 minutes)',
      Target: Match.objectLike({ DeadLetterConfig: Match.anyValue() }),
    });
    const fns = Object.keys(t.findResources('AWS::Lambda::Function'));
    expect(fns.some((id) => id.startsWith('SweeperFn'))).toBe(true);
    expect(statementsOf('SweeperFn').flatMap((s) => asArray(s.Action))).toContain('dynamodb:Query');
  });
});

describe('token key and env', () => {
  it('http and telegram read /blanket-run/token-key, scoped to that one parameter', () => {
    for (const fn of ['HttpFn', 'TelegramFn']) {
      expect(fnEnv(fn).TOKEN_KEY_PARAM).toBe('/blanket-run/token-key');
      const ssm = statementsOf(fn).filter((s) => asArray(s.Action).includes('ssm:GetParameter'));
      expect(JSON.stringify(ssm)).toContain('parameter/blanket-run/token-key');
    }
  });
  it('telegram reads the chat-id pepper from SSM', () => {
    expect(fnEnv('TelegramFn').CHAT_KEY_PEPPER_PARAM).toBe('/blanket-run/chat-key-pepper');
    expect(JSON.stringify(statementsOf('TelegramFn'))).toContain('parameter/blanket-run/chat-key-pepper');
  });
  it('the hold time is an env var on the http Lambda', () => {
    expect(fnEnv('HttpFn').CLAIM_HOLD_MINUTES).toBe('45');
  });
});

describe('telegram voice queue', () => {
  it('a voice queue feeds the telegram Lambda with limited concurrency, and a DLQ catches failures', () => {
    t.hasResourceProperties('AWS::SQS::Queue', {
      VisibilityTimeout: Match.anyValue(),
      RedrivePolicy: Match.objectLike({ maxReceiveCount: 3 }),
    });
    t.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      BatchSize: 1,
      ScalingConfig: { MaximumConcurrency: 5 },
    });
    expect(fnEnv('TelegramFn').VOICE_QUEUE_URL).toBeDefined();
    const acts = statementsOf('TelegramFn').flatMap((s) => asArray(s.Action));
    expect(acts).toContain('sqs:SendMessage');
  });
});

describe('CORS', () => {
  it('lets the browser read Retry-After and ETag, and send idempotency-key', () => {
    t.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      CorsConfiguration: Match.objectLike({ ExposeHeaders: ['retry-after', 'etag'], AllowHeaders: Match.arrayWith(['authorization', 'idempotency-key']) }),
    });
  });
});
