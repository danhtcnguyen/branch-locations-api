import { mockClient } from 'aws-sdk-client-mock';
import 'aws-sdk-client-mock-jest';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

process.env.TABLE_NAME = 'Locations';

jest.mock('../../src/shared/nominatim-client');
import { geocode } from '../../src/shared/nominatim-client';
import { NominatimNoMatchError } from '../../src/shared/errors';
import { handler } from '../../src/handlers/update-location';
import { LocationItem } from '../../src/shared/types';

const ddbMock = mockClient(DynamoDBDocumentClient);
const geocodeMock = geocode as jest.MockedFunction<typeof geocode>;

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

function event(locationId: string | undefined, body: unknown): APIGatewayProxyEventV2 {
  return {
    pathParameters: locationId ? { locationId } : undefined,
    body: JSON.stringify(body),
  } as unknown as APIGatewayProxyEventV2;
}

beforeEach(() => {
  ddbMock.reset();
  geocodeMock.mockReset();
});

describe('update-location handler', () => {
  it('returns 200, re-geocodes, and overwrites the record, preserving createdAt', async () => {
    ddbMock.on(GetCommand).resolves({ Item: existing });
    ddbMock.on(PutCommand).resolves({});
    geocodeMock.mockResolvedValue({ latitude: 40.0, longitude: -75.0 });

    const result = await handler(
      event('abc-123', { locationName: 'Philly Branch', city: 'Philadelphia', state: 'Pennsylvania', country: 'United States' }),
    );

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body as string);
    expect(body.latitude).toBe(40.0);
    expect(body.longitude).toBe(-75.0);
    expect(body.createdAt).toBe(existing.createdAt);
    expect(body.updatedAt).not.toBe(existing.updatedAt);
    expect(geocodeMock).toHaveBeenCalledTimes(1);
  });

  it('always re-geocodes even when city/state/country are unchanged from the stored record', async () => {
    ddbMock.on(GetCommand).resolves({ Item: existing });
    ddbMock.on(PutCommand).resolves({});
    geocodeMock.mockResolvedValue({ latitude: existing.latitude, longitude: existing.longitude });

    await handler(
      event('abc-123', {
        locationName: existing.locationName,
        city: existing.city,
        state: existing.state,
        country: existing.country,
      }),
    );

    expect(geocodeMock).toHaveBeenCalledTimes(1);
  });

  it('returns 404 and never calls Nominatim when the id does not exist', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });

    const result = await handler(
      event('missing-id', { locationName: 'X', city: 'Dallas', state: 'Texas', country: 'United States' }),
    );

    expect(result.statusCode).toBe(404);
    expect(geocodeMock).not.toHaveBeenCalled();
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });

  it('returns 400 when a required field is missing from the body', async () => {
    const result = await handler(event('abc-123', { locationName: 'X', city: 'Dallas' }));

    expect(result.statusCode).toBe(400);
    expect(ddbMock).toHaveReceivedCommandTimes(GetCommand, 0);
  });

  it('returns 422 and writes nothing when Nominatim has no match', async () => {
    ddbMock.on(GetCommand).resolves({ Item: existing });
    geocodeMock.mockRejectedValue(new NominatimNoMatchError());

    const result = await handler(
      event('abc-123', { locationName: 'X', city: 'Nowhereville', state: 'Nowhere', country: 'Nowhereland' }),
    );

    expect(result.statusCode).toBe(422);
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });
});
