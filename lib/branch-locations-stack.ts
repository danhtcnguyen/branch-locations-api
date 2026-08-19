import * as path from 'node:path';
import { Stack, StackProps, Duration, RemovalPolicy, CfnOutput } from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { Table, AttributeType, BillingMode } from 'aws-cdk-lib/aws-dynamodb';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';

const HANDLERS_DIR = path.join(__dirname, '..', 'src', 'handlers');

export class BranchLocationsStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const table = new Table(this, 'LocationsTable', {
      tableName: 'Locations',
      partitionKey: { name: 'locationId', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const commonFunctionProps = {
      runtime: Runtime.NODEJS_24_X,
      timeout: Duration.seconds(10),
      memorySize: 256,
      environment: { TABLE_NAME: table.tableName },
    };

    const createFn = new NodejsFunction(this, 'CreateLocationFunction', {
      ...commonFunctionProps,
      entry: path.join(HANDLERS_DIR, 'create-location.ts'),
    });
    const updateFn = new NodejsFunction(this, 'UpdateLocationFunction', {
      ...commonFunctionProps,
      entry: path.join(HANDLERS_DIR, 'update-location.ts'),
    });
    const getFn = new NodejsFunction(this, 'GetLocationFunction', {
      ...commonFunctionProps,
      entry: path.join(HANDLERS_DIR, 'get-location.ts'),
    });
    const listFn = new NodejsFunction(this, 'ListLocationsFunction', {
      ...commonFunctionProps,
      entry: path.join(HANDLERS_DIR, 'list-locations.ts'),
    });

    table.grant(createFn, 'dynamodb:PutItem');
    table.grant(updateFn, 'dynamodb:GetItem', 'dynamodb:PutItem');
    table.grant(getFn, 'dynamodb:GetItem');
    table.grant(listFn, 'dynamodb:Scan');

    const httpApi = new HttpApi(this, 'BranchLocationsHttpApi', {
      apiName: 'branch-locations-api',
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST, CorsHttpMethod.PUT, CorsHttpMethod.OPTIONS],
        allowHeaders: ['Content-Type'],
      },
    });

    httpApi.addRoutes({
      path: '/locations',
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration('CreateLocationIntegration', createFn),
    });
    httpApi.addRoutes({
      path: '/locations/{locationId}',
      methods: [HttpMethod.PUT],
      integration: new HttpLambdaIntegration('UpdateLocationIntegration', updateFn),
    });
    httpApi.addRoutes({
      path: '/locations/{locationId}',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('GetLocationIntegration', getFn),
    });
    httpApi.addRoutes({
      path: '/locations',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('ListLocationsIntegration', listFn),
    });

    new CfnOutput(this, 'ApiUrl', { value: httpApi.apiEndpoint });
  }
}
