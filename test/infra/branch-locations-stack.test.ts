import { App } from 'aws-cdk-lib/core';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { BranchLocationsStack } from '../../lib/branch-locations-stack';

function synth() {
  const app = new App();
  const stack = new BranchLocationsStack(app, 'TestStack');
  return Template.fromStack(stack);
}

describe('BranchLocationsStack', () => {
  it('creates the Locations table with locationId as the partition key, on-demand billing', () => {
    const template = synth();

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'Locations',
      KeySchema: [{ AttributeName: 'locationId', KeyType: 'HASH' }],
      BillingMode: 'PAY_PER_REQUEST',
    });
  });

  it('creates exactly 4 Lambda functions on the Node.js 24.x runtime', () => {
    const template = synth();

    const functions = template.findResources('AWS::Lambda::Function', {
      Properties: { Runtime: 'nodejs24.x' },
    });
    expect(Object.keys(functions)).toHaveLength(4);
  });

  it('never grants a wildcard dynamodb:* action to any IAM policy', () => {
    const template = synth();

    const policies = template.findResources('AWS::IAM::Policy');
    for (const policy of Object.values(policies)) {
      const statements = (policy as { Properties: { PolicyDocument: { Statement: unknown[] } } }).Properties
        .PolicyDocument.Statement;
      for (const statement of statements as Array<{ Action: string | string[] }>) {
        const actions = Array.isArray(statement.Action) ? statement.Action : [statement.Action];
        for (const action of actions) {
          expect(action).not.toBe('dynamodb:*');
          expect(typeof action === 'string' && action.startsWith('dynamodb:*')).toBe(false);
        }
      }
    }
  });

  it('exposes an HTTP API with the 4 expected routes', () => {
    const template = synth();

    template.resourceCountIs('AWS::ApiGatewayV2::Api', 1);

    const routes = template.findResources('AWS::ApiGatewayV2::Route');
    const routeKeys = Object.values(routes).map(
      (r) => (r as { Properties: { RouteKey: string } }).Properties.RouteKey,
    );

    expect(routeKeys).toEqual(
      expect.arrayContaining([
        'POST /locations',
        'PUT /locations/{locationId}',
        'GET /locations/{locationId}',
        'GET /locations',
      ]),
    );
    expect(routeKeys).toHaveLength(4);
  });

  it('outputs the API URL', () => {
    const template = synth();
    template.hasOutput('ApiUrl', Match.anyValue());
  });
});
