import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { SqsDestination } from 'aws-cdk-lib/aws-lambda-destinations';
import { SqsDlq, SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import * as schedulerTargets from 'aws-cdk-lib/aws-scheduler-targets';
import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cwActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as snsSubs from 'aws-cdk-lib/aws-sns-subscriptions';
import * as budgets from 'aws-cdk-lib/aws-budgets';
import * as amplify from 'aws-cdk-lib/aws-amplify';

/** Lambdas and their entry files, relative to the repo root. Each exports `handler`. */
export const LAMBDA_ENTRIES = {
  http: 'api/src/http.ts',
  fanout: 'api/src/fanout.ts',
  expiry: 'api/src/expiry.ts',
  sweeper: 'api/src/sweeper.ts',
  coldCheck: 'api/src/cold-check.ts',
  feeds: 'api/src/feeds/handler.ts',
  closeNight: 'api/src/close-night.ts',
  telegram: 'intake/src/telegram.ts',
  whatsapp: 'intake/src/whatsapp.ts',
} as const;
export type LambdaName = keyof typeof LAMBDA_ENTRIES;

/** Created by hand (SSM SecureString, standard tier), never by CDK. */
export const TELEGRAM_TOKEN_PARAM = '/blanket-run/telegram-token';
export const TELEGRAM_SECRET_PARAM = '/blanket-run/telegram-secret';
/** WhatsApp Business Cloud API values, created by hand once the account owner has them (docs/WHATSAPP-SETUP.md). Until then the webhook answers 503. */
export const WHATSAPP_VERIFY_TOKEN_PARAM = '/blanket-run/whatsapp-verify-token';
export const WHATSAPP_APP_SECRET_PARAM = '/blanket-run/whatsapp-app-secret';
export const WHATSAPP_ACCESS_TOKEN_PARAM = '/blanket-run/whatsapp-access-token';
export const WHATSAPP_PHONE_NUMBER_ID_PARAM = '/blanket-run/whatsapp-phone-number-id';
/** HMAC key for token cards (SecureString, created by hand): `aws ssm put-parameter --type SecureString ...`. */
export const TOKEN_KEY_PARAM = '/blanket-run/token-key';
/** Pepper for hashed Telegram chat ids (SecureString, created by hand). */
export const CHAT_KEY_PEPPER_PARAM = '/blanket-run/chat-key-pepper';
/** Operator Telegram chat for alarms (SecureString/String, created by hand; the stack only gets the NAMES). */
export const OPERATOR_TOKEN_PARAM = '/blanket-run/operator-bot-token';
export const OPERATOR_CHAT_PARAM = '/blanket-run/operator-chat-id';
export const ALERT_FORWARDER_ENTRY = 'infra/lib/alert-forwarder.ts';
export const CLAIMS_SCHEDULE_GROUP = 'claims';
/** Reference data copied next to the http and fanout bundles (read via DATA_DIR). */
export const DATA_FILES = ['shelters.json', 'collection-points.json', 'clusters.json', 'rescue-vans.json'] as const;
export const LAMBDA_DATA_DIR = '/var/task/data';

export interface BlanketRunStackProps extends cdk.StackProps {
  /** Repo root (the folder holding api/, intake/, package-lock.json). */
  readonly repoRoot: string;
  /** Email for the $20 budget and the DLQ alarm. From CDK context `budgetEmail`. */
  readonly budgetEmail?: string;
  /**
   * Forward alarms (DLQ, budget) to an operator Telegram chat. Default true. Context `operatorAlerts=false` turns it off.
   * The chat id and bot token live in SSM; only the parameter names are configurable
   * (props or context `operatorChatParam`, `operatorTokenParam`).
   */
  readonly operatorAlerts?: boolean;
  readonly operatorChatParam?: string;
  readonly operatorTokenParam?: string;
  /** SES-verified sender for Cognito email OTP. From CDK context `sesFromEmail`. */
  readonly sesFromEmail?: string;
  /** Bedrock region (default us-east-1) and plain model id (no inference profiles). */
  readonly bedrockRegion?: string;
  readonly bedrockModelId?: string;
  /**
   * false = a tiny inline stub instead of esbuild bundling (unit tests only, so the
   * tests don't depend on other packages' source). Default true.
   */
  readonly bundle?: boolean;
}

export class BlanketRunStack extends cdk.Stack {
  public readonly functions: Partial<Record<LambdaName, lambda.Function>> = {};

  constructor(scope: Construct, id: string, props: BlanketRunStackProps) {
    super(scope, id, props);

    const bedrockRegion = props.bedrockRegion ?? 'us-east-1';
    const bedrockModelId = props.bedrockModelId ?? 'amazon.nova-lite-v1:0';
    if (/^(us|eu|apac|global|in|au|jp)\./.test(bedrockModelId) || bedrockModelId.includes('inference-profile')) {
      throw new Error(`Bedrock model "${bedrockModelId}" is an inference profile; use a plain model id`);
    }
    const bundle = props.bundle ?? true;

    // ---------- Alerts topic (DLQ alarm; emailed when budgetEmail is set) ----------
    const alertsTopic = new sns.Topic(this, 'AlertsTopic', { enforceSSL: true });
    if (props.budgetEmail) alertsTopic.addSubscription(new snsSubs.EmailSubscription(props.budgetEmail));

    // ---------- Operator Telegram forwarder (so a failure reaches a phone, not only an inbox) ----------
    const ctxStr = (k: string): string | undefined => {
      const v = this.node.tryGetContext(k);
      return typeof v === 'string' && v.length > 0 ? v : undefined;
    };
    const operatorAlerts = props.operatorAlerts ?? this.node.tryGetContext('operatorAlerts') !== 'false';
    const operatorChatParam = props.operatorChatParam ?? ctxStr('operatorChatParam') ?? OPERATOR_CHAT_PARAM;
    const operatorTokenParam = props.operatorTokenParam ?? ctxStr('operatorTokenParam') ?? OPERATOR_TOKEN_PARAM;
    for (const [what, name] of [['operatorChatParam', operatorChatParam], ['operatorTokenParam', operatorTokenParam]] as const) {
      if (!name.startsWith('/')) throw new Error(`${what} must be an SSM parameter name starting with "/"`);
    }
    let alertForwarderFn: lambda.Function | undefined;
    if (operatorAlerts) {
      const fnProps = {
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        memorySize: 128,
        timeout: cdk.Duration.seconds(15),
        description: 'Blanket Run operator alert forwarder (SNS to Telegram)',
        environment: { OPERATOR_TOKEN_PARAM: operatorTokenParam, OPERATOR_CHAT_PARAM: operatorChatParam },
        logGroup: new logs.LogGroup(this, 'AlertForwarderLogs', { retention: logs.RetentionDays.TWO_WEEKS, removalPolicy: cdk.RemovalPolicy.DESTROY }),
      };
      alertForwarderFn = bundle
        ? new NodejsFunction(this, 'AlertForwarderFn', {
            ...fnProps,
            entry: join(props.repoRoot, ALERT_FORWARDER_ENTRY),
            handler: 'handler',
            projectRoot: props.repoRoot,
            depsLockFilePath: join(props.repoRoot, 'package-lock.json'),
            bundling: { format: OutputFormat.ESM, target: 'node22', minify: true, externalModules: ['@aws-sdk/*'] },
          })
        : new lambda.Function(this, 'AlertForwarderFn', {
            ...fnProps,
            handler: 'index.handler',
            code: lambda.Code.fromInline('exports.handler = async () => {};'),
          });
      alertForwarderFn.addToRolePolicy(
        new iam.PolicyStatement({
          actions: ['ssm:GetParameter', 'ssm:GetParameters'],
          resources: [operatorTokenParam, operatorChatParam].map((p) => `arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${p}`),
        }),
      );
      alertsTopic.addSubscription(new snsSubs.LambdaSubscription(alertForwarderFn));
      // AWS Budgets publishes to the topic with its service principal.
      alertsTopic.addToResourcePolicy(
        new iam.PolicyStatement({
          principals: [new iam.ServicePrincipal('budgets.amazonaws.com')],
          actions: ['sns:Publish'],
          resources: [alertsTopic.topicArn],
          conditions: { StringEquals: { 'aws:SourceAccount': this.account } },
        }),
      );
    } else if (!props.budgetEmail) {
      cdk.Annotations.of(this).addWarningV2('blanket-run:no-alert-target', 'No operator Telegram forwarder and no budgetEmail: alarms reach nobody.');
    }

    // ---------- DynamoDB single table ----------
    const table = new dynamodb.Table(this, 'Table', {
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,
      timeToLiveAttribute: 'ttl',
      encryption: dynamodb.TableEncryption.DEFAULT, // AWS-owned key
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      deletionProtection: true,
    });
    // GSI1: needs by status/priority, stock, claims by volunteer, nights, clusters (api/src/table.ts).
    table.addGlobalSecondaryIndex({
      indexName: 'GSI1',
      partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
    });
    // GSI2 (sparse): claims still en route, for the board's "On the way" column without a scan.
    table.addGlobalSecondaryIndex({
      indexName: 'GSI2',
      partitionKey: { name: 'GSI2PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI2SK', type: dynamodb.AttributeType.STRING },
    });

    // ---------- Dead-letter queue (stream ESM + Scheduler + async invokes) + alarm ----------
    const dlq = new sqs.Queue(this, 'Dlq', {
      retentionPeriod: cdk.Duration.days(14),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
    });
    const dlqAlarm = new cloudwatch.Alarm(this, 'DlqDepthAlarm', {
      alarmDescription: 'Blanket Run: messages in the DLQ (failed stream batch, schedule or async invoke)',
      metric: dlq.metricApproximateNumberOfMessagesVisible({ period: cdk.Duration.minutes(1), statistic: 'Maximum' }),
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    dlqAlarm.addAlarmAction(new cwActions.SnsAction(alertsTopic));

    // ---------- S3 voice bucket ----------
    const voiceBucket = new s3.Bucket(this, 'VoiceBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [
        { id: 'expire-voice-7d', expiration: cdk.Duration.days(7), abortIncompleteMultipartUploadAfter: cdk.Duration.days(1) },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // ---------- S3 analytics archive (nightly seal: summary.json, events.jsonl, district CSVs) ----------
    // Counts and opaque ids only. Versioned with a governance-mode Object Lock so a sealed night cannot be
    // quietly rewritten (the hash chain in DAILY# items is the second check). Never public; open data goes out
    // as the suppressed district-open.csv through the API or a later CloudFront, not by opening this bucket.
    const analyticsBucket = new s3.Bucket(this, 'AnalyticsBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      objectLockEnabled: true,
      objectLockDefaultRetention: s3.ObjectLockRetention.governance(cdk.Duration.days(400)),
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // ---------- Cognito (Essentials: email OTP, groups) ----------
    const userPool = new cognito.UserPool(this, 'UserPool', {
      featurePlan: cognito.FeaturePlan.ESSENTIALS,
      // People are onboarded by an admin (AdminCreateUser): open sign-up would let anyone burn the
      // daily email quota and claim a volunteer account.
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      // Set only by an admin (AdminUpdateUserAttributes); the app client below cannot write them.
      customAttributes: {
        shelterId: new cognito.StringAttribute({ mutable: true, minLen: 1, maxLen: 64 }),
        pointId: new cognito.StringAttribute({ mutable: true, minLen: 1, maxLen: 64 }),
      },
      autoVerify: { email: true },
      // Matches docs/ADMIN-ONBOARDING.md (12+ characters, all four classes). Admin-set temporary passwords expire in 3 days.
      passwordPolicy: {
        minLength: 12, requireLowercase: true, requireUppercase: true, requireDigits: true, requireSymbols: true,
        tempPasswordValidity: cdk.Duration.days(3),
      },
      signInPolicy: { allowedFirstAuthFactors: { password: true, emailOtp: true } },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      mfa: cognito.Mfa.OFF, // passwordless OTP cannot be combined with required MFA
      email: props.sesFromEmail
        ? cognito.UserPoolEmail.withSES({ fromEmail: props.sesFromEmail, fromName: 'Blanket Run', sesRegion: this.region })
        : undefined,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    if (!props.sesFromEmail) {
      cdk.Annotations.of(userPool).addWarningV2(
        'blanket-run:no-ses',
        'Context sesFromEmail not set: Cognito email OTP needs an SES-verified sender in the stack region (-c sesFromEmail=...).',
      );
    }
    const userPoolClient = userPool.addClient('WebClient', {
      generateSecret: false,
      authFlows: { user: true, userSrp: true }, // USER_AUTH = choice-based sign-in (EMAIL_OTP)
      preventUserExistenceErrors: true,
      accessTokenValidity: cdk.Duration.hours(8),
      idTokenValidity: cdk.Duration.hours(8),
      refreshTokenValidity: cdk.Duration.days(30),
      // The ID token carries custom:shelterId / custom:pointId (readable) but a user can never change them.
      readAttributes: new cognito.ClientAttributes().withStandardAttributes({ email: true }).withCustomAttributes('shelterId', 'pointId'),
      writeAttributes: new cognito.ClientAttributes().withStandardAttributes({ email: true }),
    });
    (['coordinator', 'volunteer', 'shelter', 'point'] as const).forEach((g, i) => {
      new cognito.CfnUserPoolGroup(this, `Group-${g}`, {
        userPoolId: userPool.userPoolId,
        groupName: g,
        precedence: i,
        description: `Blanket Run ${g}`,
      });
    });

    // ---------- AppSync Events (namespaces board + vol) ----------
    const eventsApi = new appsync.EventApi(this, 'EventsApi', {
      apiName: 'blanket-run-events',
      authorizationConfig: {
        authProviders: [
          { authorizationType: appsync.AppSyncAuthorizationType.USER_POOL, cognitoConfig: { userPool } },
          {
            authorizationType: appsync.AppSyncAuthorizationType.API_KEY,
            apiKeyConfig: { description: 'Demo board subscribe', expires: cdk.Expiration.after(cdk.Duration.days(300)) },
          },
          { authorizationType: appsync.AppSyncAuthorizationType.IAM },
        ],
        connectionAuthModeTypes: [
          appsync.AppSyncAuthorizationType.USER_POOL,
          appsync.AppSyncAuthorizationType.API_KEY,
          appsync.AppSyncAuthorizationType.IAM,
        ],
        defaultSubscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL, appsync.AppSyncAuthorizationType.API_KEY],
        // Only Lambdas (SigV4/IAM) publish; browsers never publish.
        defaultPublishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
      },
    });
    eventsApi.addChannelNamespace('board');
    eventsApi.addChannelNamespace('vol', {
      authorizationConfig: {
        // A volunteer's own channel: Cognito only, never the public API key.
        subscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
        publishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
      },
    });
    const eventsHttpUrl = `https://${eventsApi.httpDns}/event`;
    const eventsRealtimeUrl = `wss://${eventsApi.realtimeDns}/event/realtime`;

    // ---------- Scheduler group + role (claim expiry) ----------
    new scheduler.ScheduleGroup(this, 'ClaimsScheduleGroup', {
      scheduleGroupName: CLAIMS_SCHEDULE_GROUP,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    const schedulerRole = new iam.Role(this, 'SchedulerRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com', {
        conditions: { StringEquals: { 'aws:SourceAccount': this.account } },
      }),
      description: 'EventBridge Scheduler: invoke expiry (claim-<id>) and cold-check Lambdas',
    });
    dlq.grantSendMessages(schedulerRole);

    // ---------- Lambdas ----------
    const commonEnv: Record<string, string> = {
      TABLE_NAME: table.tableName,
      POWERTOOLS_SERVICE_NAME: 'blanket-run',
      POWERTOOLS_METRICS_NAMESPACE: 'BlanketRun',
      POWERTOOLS_LOG_LEVEL: 'INFO',
      POWERTOOLS_TRACER_CAPTURE_RESPONSE: 'false',
      NODE_OPTIONS: '--enable-source-maps',
      APPSYNC_EVENTS_URL: eventsHttpUrl, // publish-appsync.ts: SigV4 (IAM) when APPSYNC_API_KEY is unset
    };

    // Voice notes are acknowledged to Telegram at once and processed from this queue (at most 5 at a time).
    const voiceQueue = new sqs.Queue(this, 'VoiceQueue', {
      visibilityTimeout: cdk.Duration.seconds(180), // above the telegram Lambda timeout (120 s)
      retentionPeriod: cdk.Duration.hours(6),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    const makeFn = (name: LambdaName, opts: { timeout?: number; memory?: number; env?: Record<string, string>; data?: boolean } = {}) => {
      const rel = LAMBDA_ENTRIES[name];
      const entry = join(props.repoRoot, rel);
      if (bundle && !existsSync(entry)) {
        console.warn(`[blanket-run infra] WARNING: ${rel} not found; the "${name}" Lambda is skipped in this synth.`);
        cdk.Annotations.of(this).addWarningV2(`blanket-run:missing-${name}`, `${rel} missing; "${name}" Lambda skipped`);
        return undefined;
      }
      const id = cap(name);
      const logGroup = new logs.LogGroup(this, `${id}Logs`, {
        retention: logs.RetentionDays.TWO_WEEKS,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      });
      const base = {
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        tracing: lambda.Tracing.ACTIVE, // adds the documented xray:Put* on "*"
        memorySize: opts.memory ?? 512,
        timeout: cdk.Duration.seconds(opts.timeout ?? 15),
        logGroup,
        environment: { ...commonEnv, ...(opts.data ? { DATA_DIR: LAMBDA_DATA_DIR } : {}), ...opts.env },
        description: `Blanket Run ${name}`,
      };
      const fn = bundle
        ? new NodejsFunction(this, `${id}Fn`, {
            ...base,
            entry,
            handler: 'handler',
            projectRoot: props.repoRoot,
            depsLockFilePath: join(props.repoRoot, 'package-lock.json'),
            bundling: {
              format: OutputFormat.ESM,
              target: 'node22',
              minify: true,
              sourceMap: true,
              mainFields: ['module', 'main'],
              externalModules: ['@aws-sdk/*'], // provided by the Node 22 runtime
              banner: "import { createRequire } from 'module';const require = createRequire(import.meta.url);",
              ...(opts.data ? { commandHooks: copyDataHooks } : {}),
            },
          })
        : new lambda.Function(this, `${id}Fn`, {
            ...base,
            handler: 'index.handler',
            code: lambda.Code.fromInline('exports.handler = async () => ({ statusCode: 200 });'),
          });
      this.functions[name] = fn;
      return fn;
    };

    const expiryFn = makeFn('expiry');
    const sweeperFn = makeFn('sweeper', { timeout: 60 });
    const httpFn = makeFn('http', { data: true, env: { CLAIM_HOLD_MINUTES: '45', TOKEN_KEY_PARAM } });
    // fanout creates the per-claim expiry schedule when the claim arrives on the stream.
    const fanoutFn = makeFn('fanout', {
      timeout: 60,
      data: true,
      env: {
        SCHEDULE_GROUP: CLAIMS_SCHEDULE_GROUP,
        SCHEDULER_ROLE_ARN: schedulerRole.roleArn,
        SCHEDULER_DLQ_ARN: dlq.queueArn,
        // Unset when the expiry Lambda is missing → api falls back to lazy expiry on read.
        ...(expiryFn ? { SCHEDULER_TARGET_ARN: expiryFn.functionArn } : {}),
      },
    });
    const closeNightFn = makeFn('closeNight', { timeout: 120, data: true, env: { ANALYTICS_BUCKET: analyticsBucket.bucketName } });
    const coldCheckFn = makeFn('coldCheck', { timeout: 60, data: true }); // data: shelter districts for the hourly snapshot
    // Official feeds (SACHET, DUSIB occupancy, air quality): public GETs out, counts and official text in.
    const feedsFn = makeFn('feeds', { timeout: 60 });
    const telegramFn = makeFn('telegram', {
      timeout: 120, // voice: Transcribe job + Bedrock + Polly
      memory: 1024,
      env: {
        BEDROCK_REGION: bedrockRegion,
        BEDROCK_MODEL_ID: bedrockModelId,
        VOICE_BUCKET: voiceBucket.bucketName,
        TELEGRAM_TOKEN_PARAM,
        TELEGRAM_SECRET_PARAM,
        TOKEN_KEY_PARAM,
        CHAT_KEY_PEPPER_PARAM,
        VOICE_QUEUE_URL: voiceQueue.queueUrl,
        POLLY_REGION: this.region,
        POLLY_VOICE_ID: 'Kajal',
        TRANSCRIBE_LANGUAGE: 'hi-IN',
      },
    });

    // WhatsApp: same bot logic behind Meta's webhook (intake/src/whatsapp.ts). Text only; no voice queue.
    const whatsappFn = makeFn('whatsapp', {
      timeout: 30,
      memory: 512,
      env: {
        BEDROCK_REGION: bedrockRegion,
        BEDROCK_MODEL_ID: bedrockModelId,
        TOKEN_KEY_PARAM,
        CHAT_KEY_PEPPER_PARAM,
        WHATSAPP_VERIFY_TOKEN_PARAM,
        WHATSAPP_APP_SECRET_PARAM,
        WHATSAPP_ACCESS_TOKEN_PARAM,
        WHATSAPP_PHONE_NUMBER_ID_PARAM,
      },
    });

    // expiry: table; invoked by Scheduler (async → DLQ on failure)
    if (expiryFn) {
      table.grantReadWriteData(expiryFn);
      expiryFn.grantInvoke(schedulerRole);
      expiryFn.configureAsyncInvoke({ retryAttempts: 2, onFailure: new SqsDestination(dlq) });
      eventsApi.grantPublish(expiryFn);
    }

    // sweeper: every 5 minutes, expire holds whose per-claim schedule failed or never fired
    if (sweeperFn) {
      table.grantReadWriteData(sweeperFn);
      sweeperFn.configureAsyncInvoke({ retryAttempts: 2, onFailure: new SqsDestination(dlq) });
      new scheduler.Schedule(this, 'SweeperEvery5Min', {
        description: 'Blanket Run: expire overdue claim holds (safety net for the per-claim schedules)',
        schedule: scheduler.ScheduleExpression.rate(cdk.Duration.minutes(5)),
        target: new schedulerTargets.LambdaInvoke(sweeperFn, {
          role: schedulerRole,
          deadLetterQueue: dlq,
          retryAttempts: 2,
          input: scheduler.ScheduleTargetInput.fromObject({ source: 'sweeper-5min' }),
        }),
      });
    }

    // http: table only (claim schedules are created by fanout)
    if (httpFn) {
      table.grantReadWriteData(httpFn);
      eventsApi.grantPublish(httpFn);
      httpFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'ReadTokenKey',
          actions: ['ssm:GetParameter'],
          resources: [`arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${TOKEN_KEY_PARAM}`],
        }),
      );
    }

    // fanout: stream (bisect, 3 retries, DLQ, partial batch failures) + publish
    if (fanoutFn) {
      // Includes dynamodb:UpdateItem: reduceNeed and the claim redirect mark (createMarkRedirected).
      table.grantReadWriteData(fanoutFn);
      fanoutFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'ClaimSchedules',
          actions: ['scheduler:CreateSchedule', 'scheduler:GetSchedule', 'scheduler:DeleteSchedule'],
          resources: [`arn:${this.partition}:scheduler:${this.region}:${this.account}:schedule/${CLAIMS_SCHEDULE_GROUP}/*`],
        }),
      );
      fanoutFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'PassSchedulerRole',
          actions: ['iam:PassRole'],
          resources: [schedulerRole.roleArn],
          conditions: { StringEquals: { 'iam:PassedToService': 'scheduler.amazonaws.com' } },
        }),
      );
      // Explicit stream grant: CDK's grantStreamRead adds dynamodb:ListStreams on "*".
      fanoutFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'ReadTableStream',
          actions: ['dynamodb:DescribeStream', 'dynamodb:GetRecords', 'dynamodb:GetShardIterator', 'dynamodb:ListStreams'],
          resources: [table.tableStreamArn!],
        }),
      );
      dlq.grantSendMessages(fanoutFn);
      new lambda.EventSourceMapping(this, 'FanoutStreamMapping', {
        target: fanoutFn,
        eventSourceArn: table.tableStreamArn!,
        startingPosition: lambda.StartingPosition.LATEST,
        batchSize: 100,
        maxBatchingWindow: cdk.Duration.seconds(1),
        bisectBatchOnError: true,
        retryAttempts: 3,
        reportBatchItemFailures: true,
        onFailure: new SqsDlq(dlq),
      });
      eventsApi.grantPublish(fanoutFn);
    }

    // cold-check: hourly at :05 IST
    if (coldCheckFn) {
      table.grantReadWriteData(coldCheckFn);
      coldCheckFn.configureAsyncInvoke({ retryAttempts: 2, onFailure: new SqsDestination(dlq) });
      eventsApi.grantPublish(coldCheckFn);
      new scheduler.Schedule(this, 'ColdCheckHourly', {
        description: 'Blanket Run: hourly Open-Meteo cold check for Delhi',
        schedule: scheduler.ScheduleExpression.cron({ minute: '5', timeZone: cdk.TimeZone.ASIA_KOLKATA }),
        target: new schedulerTargets.LambdaInvoke(coldCheckFn, {
          role: schedulerRole,
          deadLetterQueue: dlq,
          retryAttempts: 3,
          input: scheduler.ScheduleTargetInput.fromObject({ source: 'cold-check-hourly' }),
        }),
      });
    }

    // feeds: SACHET every 15 min, DUSIB occupancy 11:30 and 23:00 IST (after the morning and night counts), air hourly
    if (feedsFn) {
      table.grantReadWriteData(feedsFn); // feed items, and a read + raise of tonight's NIGHT# item after a SACHET poll
      feedsFn.configureAsyncInvoke({ retryAttempts: 2, onFailure: new SqsDestination(dlq) });
      const feedTarget = (job: 'sachet' | 'occupancy' | 'air' | 'weather') => new schedulerTargets.LambdaInvoke(feedsFn, {
        role: schedulerRole,
        deadLetterQueue: dlq,
        retryAttempts: 2,
        input: scheduler.ScheduleTargetInput.fromObject({ job }),
      });
      new scheduler.Schedule(this, 'FeedSachet15Min', {
        description: 'Blanket Run: poll the official SACHET (NDMA) alert feed for Delhi',
        schedule: scheduler.ScheduleExpression.rate(cdk.Duration.minutes(15)),
        target: feedTarget('sachet'),
      });
      for (const [name, hour, minute] of [['Morning', '11', '30'], ['Night', '23', '0']] as const) {
        new scheduler.Schedule(this, `FeedOccupancy${name}`, {
          description: `Blanket Run: DUSIB occupancy report (${hour}:${minute.padStart(2, '0')} IST)`,
          schedule: scheduler.ScheduleExpression.cron({ minute, hour, timeZone: cdk.TimeZone.ASIA_KOLKATA }),
          target: feedTarget('occupancy'),
        });
      }
      new scheduler.Schedule(this, 'FeedWeather10Min', {
        description: 'Blanket Run: live Delhi conditions (Open-Meteo current) every 10 minutes',
        schedule: scheduler.ScheduleExpression.rate(cdk.Duration.minutes(10)),
        target: feedTarget('weather'),
      });
      new scheduler.Schedule(this, 'FeedAirHourly', {
        description: 'Blanket Run: hourly Open-Meteo air quality for Delhi',
        schedule: scheduler.ScheduleExpression.cron({ minute: '20', timeZone: cdk.TimeZone.ASIA_KOLKATA }),
        target: feedTarget('air'),
      });
    }

    // close-night: 09:00 IST, seals the night that just ended (DAILY# item + S3 objects + hash chain)
    if (closeNightFn) {
      table.grantReadWriteData(closeNightFn);
      closeNightFn.addToRolePolicy(new iam.PolicyStatement({
        sid: 'WriteNightArchive', actions: ['s3:PutObject'], resources: [analyticsBucket.arnForObjects('nights/*')],
      }));
      closeNightFn.configureAsyncInvoke({ retryAttempts: 2, onFailure: new SqsDestination(dlq) });
      new scheduler.Schedule(this, 'CloseNightDaily', {
        description: 'Blanket Run: close and seal the night that ended at 09:00 IST',
        schedule: scheduler.ScheduleExpression.cron({ minute: '0', hour: '9', timeZone: cdk.TimeZone.ASIA_KOLKATA }),
        target: new schedulerTargets.LambdaInvoke(closeNightFn, {
          role: schedulerRole,
          deadLetterQueue: dlq,
          retryAttempts: 3,
          input: scheduler.ScheduleTargetInput.fromObject({ source: 'close-night-0900-ist' }),
        }),
      });
    }

    // telegram: function URL (auth NONE; X-Telegram-Bot-Api-Secret-Token checked in code)
    let telegramUrl: lambda.FunctionUrl | undefined;
    if (telegramFn) {
      table.grantReadWriteData(telegramFn); // ChatStore (TGCHAT#/TGUPD#) and saveNeed (repo.upsertNeed)
      voiceBucket.grantReadWrite(telegramFn); // Transcribe reads/writes with the caller's credentials
      eventsApi.grantPublish(telegramFn);
      telegramFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'ReadTelegramSecrets',
          actions: ['ssm:GetParameter'],
          resources: [TELEGRAM_TOKEN_PARAM, TELEGRAM_SECRET_PARAM, TOKEN_KEY_PARAM, CHAT_KEY_PEPPER_PARAM].map(
            (p) => `arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${p}`,
          ),
        }),
      );
      telegramFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'BedrockNovaLiteOnly',
          actions: ['bedrock:InvokeModel'], // Converse is authorised by bedrock:InvokeModel
          resources: [`arn:${this.partition}:bedrock:${bedrockRegion}::foundation-model/${bedrockModelId}`],
        }),
      );
      telegramFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'TranscribeVoiceNotes',
          actions: ['transcribe:StartTranscriptionJob', 'transcribe:GetTranscriptionJob', 'transcribe:DeleteTranscriptionJob'],
          resources: [`arn:${this.partition}:transcribe:${this.region}:${this.account}:transcription-job/*`],
        }),
      );
      telegramFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'PollyReplies',
          actions: ['polly:SynthesizeSpeech'],
          resources: [`arn:${this.partition}:polly:${this.region}:${this.account}:lexicon/*`],
        }),
      );
      // The webhook answers 200 at once and queues voice notes; the same function works the queue,
      // five at a time, so a flood of voice notes cannot take every Lambda slot from the API.
      // (reservedConcurrentExecutions needs the account quota raised above 10; see research/09 P0-1.)
      voiceQueue.grantSendMessages(telegramFn);
      telegramFn.addEventSource(new SqsEventSource(voiceQueue, { batchSize: 1, maxConcurrency: 5, reportBatchItemFailures: true }));
      telegramUrl = telegramFn.addFunctionUrl({ authType: lambda.FunctionUrlAuthType.NONE });
    }

    // whatsapp: function URL (auth NONE; Meta's X-Hub-Signature-256 is checked in code, the GET handshake needs the verify token)
    let whatsappUrl: lambda.FunctionUrl | undefined;
    if (whatsappFn) {
      table.grantReadWriteData(whatsappFn); // ChatStore (TGCHAT#/TGUPD#, own pepper) and saveNeed (repo.upsertNeed)
      eventsApi.grantPublish(whatsappFn);
      whatsappFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'ReadWhatsAppSecrets',
          actions: ['ssm:GetParameter'],
          resources: [WHATSAPP_VERIFY_TOKEN_PARAM, WHATSAPP_APP_SECRET_PARAM, WHATSAPP_ACCESS_TOKEN_PARAM, WHATSAPP_PHONE_NUMBER_ID_PARAM, TOKEN_KEY_PARAM, CHAT_KEY_PEPPER_PARAM].map(
            (p) => `arn:${this.partition}:ssm:${this.region}:${this.account}:parameter${p}`,
          ),
        }),
      );
      whatsappFn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'BedrockNovaLiteOnly',
          actions: ['bedrock:InvokeModel'],
          resources: [`arn:${this.partition}:bedrock:${bedrockRegion}::foundation-model/${bedrockModelId}`],
        }),
      );
      whatsappUrl = whatsappFn.addFunctionUrl({ authType: lambda.FunctionUrlAuthType.NONE });
    }

    // ---------- HTTP API: Cognito JWT authorizer, throttle 300 rps / burst 600 (+ per-route limits) ----------
    const httpApi = new apigw.HttpApi(this, 'HttpApi', {
      apiName: 'blanket-run-api',
      createDefaultStage: false,
      corsPreflight: {
        allowOrigins: ['*'], // bearer-token API, no cookies
        allowMethods: [apigw.CorsHttpMethod.GET, apigw.CorsHttpMethod.POST, apigw.CorsHttpMethod.DELETE, apigw.CorsHttpMethod.OPTIONS],
        allowHeaders: ['authorization', 'content-type', 'idempotency-key', 'x-client-at'],
        exposeHeaders: ['retry-after', 'etag'], // the web outbox reads Retry-After from a 503
        maxAge: cdk.Duration.hours(1),
      },
    });
    const stage = new apigw.HttpStage(this, 'HttpStage', {
      httpApi,
      stageName: '$default',
      autoDeploy: true,
      throttle: { rateLimit: 300, burstLimit: 600 },
    });
    const httpRoutes: apigw.HttpRoute[] = [];
    if (httpFn) {
      const integration = new HttpLambdaIntegration('HttpIntegration', httpFn);
      const authorizer = new HttpUserPoolAuthorizer('CognitoJwt', userPool, { userPoolClients: [userPoolClient] });
      // Public (no login): tonight's cold level and token-card lookups.
      httpRoutes.push(...httpApi.addRoutes({ path: '/night', methods: [apigw.HttpMethod.GET], integration }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/weather', methods: [apigw.HttpMethod.GET], integration }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/tokens/{code}', methods: [apigw.HttpMethod.GET], integration }));
      // Hot routes get their own route key so they can carry their own throttle (see below).
      httpRoutes.push(...httpApi.addRoutes({ path: '/claims', methods: [apigw.HttpMethod.POST], integration, authorizer }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/board', methods: [apigw.HttpMethod.GET], integration, authorizer }));
      // Each route key has its own throttle bucket, so a flood on one read must not use up the shared proxy bucket
      // (picked, delivered, stock, feeds...). The polled reads get their own keys.
      httpRoutes.push(...httpApi.addRoutes({ path: '/runs', methods: [apigw.HttpMethod.GET], integration, authorizer }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/shelters/{id}/view', methods: [apigw.HttpMethod.GET], integration, authorizer }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/needs', methods: [apigw.HttpMethod.POST], integration, authorizer }));
      httpRoutes.push(...httpApi.addRoutes({ path: '/feeds/current', methods: [apigw.HttpMethod.GET], integration, authorizer }));
      // Everything else needs a Cognito JWT; the handler checks cognito:groups per route.
      httpRoutes.push(...httpApi.addRoutes({ path: '/{proxy+}', methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST, apigw.HttpMethod.DELETE], integration, authorizer }));
    }

    if (httpFn) {
      // Per-route throttles (requests/s, burst): 1,000 users share these.
      // CfnStage.routeSettings is passed through verbatim, so the keys are CloudFormation's.
      const perRoute = (rate: number, burst: number) => ({ ThrottlingRateLimit: rate, ThrottlingBurstLimit: burst });
      // routeSettings name routes by key, so the stage must be created after them.
      for (const r of httpRoutes) (stage.node.defaultChild as apigw.CfnStage).addDependency(r.node.defaultChild as cdk.CfnResource);
      (stage.node.defaultChild as apigw.CfnStage).routeSettings = {
        'POST /claims': perRoute(100, 300),
        'GET /board': perRoute(20, 50),
        'GET /tokens/{code}': perRoute(5, 10),
        'GET /night': perRoute(20, 50),
        'GET /weather': perRoute(20, 50),
        // 800 volunteers polling /runs every ~20 s is ~40 rps (ETag 304s); 150 caretakers poll their view.
        'GET /runs': perRoute(150, 300),
        'GET /shelters/{id}/view': perRoute(40, 80),
        'POST /needs': perRoute(30, 60),
        'GET /feeds/current': perRoute(20, 40),
      };
    }

    // ---------- Amplify Hosting (manual zip deploys: no repo, no tokens) ----------
    // Response headers for every file. CSP is conservative: scripts only from the app itself, API Gateway and
    // Cognito for connections, OpenStreetMap tiles for the map. 'unsafe-inline' is for styles only (React style
    // attributes); there are no inline scripts. Geolocation is allowed for the app itself, everything else off.
    const csp = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://tile.openstreetmap.org",
      "font-src 'self' data:",
      // tile.openstreetmap.org is here too: the service worker fetches map tiles itself (offline cache), and a worker's fetches follow the connect-src of its own script.
      `connect-src 'self' https://*.execute-api.${this.region}.amazonaws.com https://cognito-idp.${this.region}.amazonaws.com https://tile.openstreetmap.org`,
      "worker-src 'self'",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ');
    const headerLines = (pattern: string, headers: Record<string, string>) => [
      `    - pattern: '${pattern}'`,
      '      headers:',
      ...Object.entries(headers).flatMap(([key, value]) => [`        - key: '${key}'`, `          value: "${value}"`]),
    ];
    const customHeaders = [
      'customHeaders:',
      ...headerLines('**', {
        'Content-Security-Policy': csp,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'X-Frame-Options': 'DENY',
      }),
      // A new deploy must reach phones at once: the worker and the shell are never served from a stale cache.
      ...headerLines('/sw.js', { 'Cache-Control': 'no-cache' }),
      ...headerLines('/index.html', { 'Cache-Control': 'no-cache' }),
    ].join('\n');
    const amplifyApp = new amplify.CfnApp(this, 'WebApp', {
      name: 'blanket-run-web',
      platform: 'WEB',
      customHeaders,
      customRules: [
        {
          // SPA fallback: unknown paths → index.html, real files untouched.
          source: '</^[^.]+$|\\.(?!(css|gif|ico|jpg|jpeg|js|json|png|svg|txt|webmanifest|woff|woff2|map)$)([^.]+$)/>',
          target: '/index.html',
          status: '200',
        },
      ],
    });
    const amplifyBranch = new amplify.CfnBranch(this, 'WebMain', {
      appId: amplifyApp.attrAppId,
      branchName: 'main',
      stage: 'PRODUCTION',
      enableAutoBuild: false,
    });

    // ---------- Budget: $20/month (context budgetEmail; never hard-coded) ----------
    if (props.budgetEmail || alertForwarderFn) {
      const subscribers = [
        ...(props.budgetEmail ? [{ subscriptionType: 'EMAIL', address: props.budgetEmail }] : []),
        ...(alertForwarderFn ? [{ subscriptionType: 'SNS', address: alertsTopic.topicArn }] : []),
      ];
      new budgets.CfnBudget(this, 'Budget', {
        budget: {
          budgetName: 'blanket-run-20usd',
          budgetType: 'COST',
          timeUnit: 'MONTHLY',
          budgetLimit: { amount: 20, unit: 'USD' },
        },
        notificationsWithSubscribers: [
          {
            notification: { notificationType: 'ACTUAL', comparisonOperator: 'GREATER_THAN', threshold: 80, thresholdType: 'PERCENTAGE' },
            subscribers,
          },
          {
            notification: { notificationType: 'FORECASTED', comparisonOperator: 'GREATER_THAN', threshold: 100, thresholdType: 'PERCENTAGE' },
            subscribers,
          },
        ],
      });
    } else {
      console.warn('[blanket-run infra] WARNING: no budgetEmail and operator alerts are off; the $20 budget is skipped.');
      cdk.Annotations.of(this).addWarningV2('blanket-run:no-budget-email', 'Set -c budgetEmail=... or enable operator alerts to create the $20 budget.');
    }
    if (!props.budgetEmail && alertForwarderFn) {
      cdk.Annotations.of(this).addInfoV2('blanket-run:no-budget-email', 'No budgetEmail: alarms and budget go to the operator Telegram chat only. Create the two SSM parameters (docs/ADMIN-ONBOARDING.md).');
    }

    // ---------- Error alarms on the Lambdas that move stock or talk to caretakers (same topic) ----------
    // Two bad 5-minute windows in a row, so one cold-start blip does not wake anyone at night.
    for (const name of ['sweeper', 'expiry', 'fanout', 'telegram'] as const) {
      const fn = this.functions[name];
      if (!fn) continue;
      new cloudwatch.Alarm(this, `${cap(name)}ErrorsAlarm`, {
        alarmDescription: `Blanket Run: the ${name} Lambda is failing (2 of 2 windows). Runbook: docs/ADMIN-ONBOARDING.md`,
        metric: fn.metricErrors({ period: cdk.Duration.minutes(5), statistic: 'Sum' }),
        threshold: 0,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        evaluationPeriods: 2,
        datapointsToAlarm: 2,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }).addAlarmAction(new cwActions.SnsAction(alertsTopic));
    }

    // ---------- Outputs ----------
    new cdk.CfnOutput(this, 'ApiUrl', { value: stage.url });
    new cdk.CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, 'AppSyncEventsUrl', { value: eventsHttpUrl });
    new cdk.CfnOutput(this, 'AppSyncEventsRealtimeUrl', { value: eventsRealtimeUrl });
    new cdk.CfnOutput(this, 'WhatsAppWebhookUrl', { value: whatsappUrl?.url ?? 'not-built (intake/src/whatsapp.ts missing at synth)' });
    new cdk.CfnOutput(this, 'TelegramUrl', { value: telegramUrl?.url ?? 'not-built (intake/src/telegram.ts missing at synth)' });
    new cdk.CfnOutput(this, 'TableName', { value: table.tableName });
    new cdk.CfnOutput(this, 'VoiceBucketName', { value: voiceBucket.bucketName });
    new cdk.CfnOutput(this, 'AnalyticsBucketName', { value: analyticsBucket.bucketName });
    new cdk.CfnOutput(this, 'OperatorAlertParams', { value: alertForwarderFn ? `${operatorTokenParam} ${operatorChatParam}` : 'operator alerts off' });
    new cdk.CfnOutput(this, 'DlqUrl', { value: dlq.queueUrl });
    new cdk.CfnOutput(this, 'AmplifyAppId', { value: amplifyApp.attrAppId });
    new cdk.CfnOutput(this, 'AmplifyUrl', { value: `https://${amplifyBranch.branchName}.${amplifyApp.attrDefaultDomain}` });
  }
}

/** esbuild hooks: copy data/*.json (those that exist at synth time) next to the bundle. */
const copyDataHooks = {
  beforeBundling: () => [] as string[],
  beforeInstall: () => [] as string[],
  afterBundling: (inputDir: string, outputDir: string): string[] => [
    `mkdir -p "${outputDir}/data"`,
    ...DATA_FILES.map((f) => `if [ -f "${inputDir}/data/${f}" ]; then cp "${inputDir}/data/${f}" "${outputDir}/data/${f}"; fi`),
  ],
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
