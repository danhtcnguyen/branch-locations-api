import { mockClient } from 'aws-sdk-client-mock';
import 'aws-sdk-client-mock-jest';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

process.env.TABLE_NAME = 'Locations';

jest.mock('../../src/shared/nominatim-client');
import { geocode } from '../../src/shared/nominatim-client';
import { NominatimNoMatchError, NominatimUpstreamError } from '../../src/shared/errors';
import { handler } from '../../src/handlers/create-location';

const ddbMock = mockClient(DynamoDBDocumentClient);
const geocodeMock = geocode as jest.MockedFunction<typeof geocode>;

function event(body: unknown): APIGatewayProxyEventV2 {
  return { body: JSON.stringify(body) } as APIGatewayProxyEventV2;
}

beforeEach(() => {
  ddbMock.reset();
  geocodeMock.mockReset();
});

describe('create-location handler', () => {
  it('returns 201 and persists the item with geocoded lat/lon', async () => {
    geocodeMock.mockResolvedValue({ latitude: 32.7762719, longitude: -96.7968559 });
    ddbMock.on(PutCommand).resolves({});

    const result = await handler(
      event({ locationName: 'Dallas Branch', city: 'Dallas', state: 'Texas', country: 'United States' }),
    );

    expect(result.statusCode).toBe(201);
    const body = JSON.parse(result.body as string);
    expect(body.latitude).toBe(32.7762719);
    expect(body.longitude).toBe(-96.7968559);
    expect(body.locationId).toEqual(expect.any(String));
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 1);
  });

  it.each([
    ['locationName', { city: 'Dallas', state: 'Texas', country: 'United States' }],
    ['city', { locationName: 'Dallas Branch', state: 'Texas', country: 'United States' }],
    ['state', { locationName: 'Dallas Branch', city: 'Dallas', country: 'United States' }],
    ['country', { locationName: 'Dallas Branch', city: 'Dallas', state: 'Texas' }],
  ])('returns 400 when %s is missing', async (_field, body) => {
    const result = await handler(event(body));

    expect(result.statusCode).toBe(400);
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });

  it('returns 400 and rejects client-supplied latitude/longitude', async () => {
    const result = await handler(
      event({
        locationName: 'Dallas Branch',
        city: 'Dallas',
        state: 'Texas',
        country: 'United States',
        latitude: 1,
        longitude: 1,
      }),
    );

    expect(result.statusCode).toBe(400);
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });

  it('returns 422 and writes nothing when Nominatim has no match', async () => {
    geocodeMock.mockRejectedValue(new NominatimNoMatchError());

    const result = await handler(
      event({ locationName: 'Nowhere Branch', city: 'Nowhereville', state: 'Nowhere', country: 'Nowhereland' }),
    );

    expect(result.statusCode).toBe(422);
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });

  it('returns 502 and writes nothing when Nominatim is unreachable', async () => {
    geocodeMock.mockRejectedValue(new NominatimUpstreamError());

    const result = await handler(
      event({ locationName: 'Dallas Branch', city: 'Dallas', state: 'Texas', country: 'United States' }),
    );

    expect(result.statusCode).toBe(502);
    expect(ddbMock).toHaveReceivedCommandTimes(PutCommand, 0);
  });
});
