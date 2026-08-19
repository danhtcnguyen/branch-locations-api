#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { BranchLocationsStack } from '../lib/branch-locations-stack';

const app = new cdk.App();
new BranchLocationsStack(app, 'BranchLocationsStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});
