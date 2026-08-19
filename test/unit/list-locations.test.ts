import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

process.env.TABLE_NAME = 'Locations';

import { handler } from '../../src/handlers/list-locations';
import { LocationItem } from '../../src/shared/types';

const ddbMock = mockClient(DynamoDBDocumentClient);

const item: LocationItem = {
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

beforeEach(() => {
  ddbMock.reset();
});

describe('list-locations handler', () => {
  it('returns 200 with items and a count', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [item] });

    const result = await handler();

    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body as string)).toEqual({ items: [item], count: 1 });
  });

  it('returns an empty list when the table is empty', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [] });

    const result = await handler();

    expect(JSON.parse(result.body as string)).toEqual({ items: [], count: 0 });
  });

  it('returns 500 when the scan fails', async () => {
    ddbMock.on(ScanCommand).rejects(new Error('boom'));

    const result = await handler();

    expect(result.statusCode).toBe(500);
  });
});
