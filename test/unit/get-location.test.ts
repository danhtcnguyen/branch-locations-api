import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

process.env.TABLE_NAME = 'Locations';

import { handler } from '../../src/handlers/get-location';
import { LocationItem } from '../../src/shared/types';

const ddbMock = mockClient(DynamoDBDocumentClient);

const existing: LocationItem = {
  locationId: 'abc-123',
  locationName: 'Dallas Branch',
  city: 'Dallas',
  state: 'Texas',
  country: 'United States',
  latitude: 32.7762719,
  longitude: -96.7968559,
  createdAt: '2020-01-01T00:00:00.000Z',
  updatedAt: '2020-01-01T00:00:00.000Z',
};

function event(locationId: string | undefined): APIGatewayProxyEventV2 {
  return { pathParameters: locationId ? { locationId } : undefined } as unknown as APIGatewayProxyEventV2;
}

beforeEach(() => {
  ddbMock.reset();
});

describe('get-location handler', () => {
  it('returns 200 with the item when found', async () => {
    ddbMock.on(GetCommand).resolves({ Item: existing });

    const result = await handler(event('abc-123'));

    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body as string)).toEqual(existing);
  });

  it('returns 404 when the item does not exist', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });

    const result = await handler(event('missing-id'));

    expect(result.statusCode).toBe(404);
  });
});
