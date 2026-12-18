#!/usr/bin/env node
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cdk from 'aws-cdk-lib';
import { BlanketRunStack } from '../lib/blanket-run-stack.js';

const app = new cdk.App();
const ctx = (k: string): string | undefined => {
  const v = app.node.tryGetContext(k);
  return typeof v === 'string' && v.length > 0 ? v : undefined;
};

// The account's region is fixed by AWS at sign-up (India → ap-southeast-2 Sydney).
// Override with -c region=... or CDK_DEPLOY_REGION. Bedrock is called cross-Region
// (us-east-1, plain model id) from the Lambda SDK client; no resources are created there.
const region = ctx('region') ?? process.env.CDK_DEPLOY_REGION ?? 'ap-southeast-2';

new BlanketRunStack(app, 'BlanketRun', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region },
  repoRoot: resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  budgetEmail: ctx('budgetEmail'),
  sesFromEmail: ctx('sesFromEmail'),
  bedrockRegion: ctx('bedrockRegion') ?? process.env.BEDROCK_REGION ?? 'us-east-1',
  bedrockModelId: ctx('bedrockModelId') ?? process.env.BEDROCK_MODEL_ID ?? 'amazon.nova-lite-v1:0',
  description: 'Blanket Run: relief logistics for Delhi cold nights (AWS Winter Hacks 2026)',
  tags: { project: 'blanket-run' },
});
