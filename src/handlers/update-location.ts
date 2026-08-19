import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { locationInputSchema } from '../shared/schemas';
import { geocode } from '../shared/nominatim-client';
import { getLocation, putLocation } from '../shared/locations-repository';
import { ok, errorResponse } from '../shared/http';
import { NotFoundError, ValidationError } from '../shared/errors';
import { LocationItem } from '../shared/types';
import { parseJsonBody } from '../shared/parse-body';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const locationId = event.pathParameters?.locationId;
    if (!locationId) {
      throw new ValidationError('locationId path parameter is required');
    }

    const parsed = locationInputSchema.safeParse(parseJsonBody(event.body));
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const input = parsed.data;

    const existing = await getLocation(locationId);
    if (!existing) {
      throw new NotFoundError(`No location found with id ${locationId}`);
    }

    const { latitude, longitude } = await geocode({
      city: input.city,
      state: input.state,
      country: input.country,
    });

    const updated: LocationItem = {
      ...existing,
      locationName: input.locationName,
      city: input.city,
      state: input.state,
      country: input.country,
      latitude,
      longitude,
      updatedAt: new Date().toISOString(),
    };

    await putLocation(updated);

    return ok(updated);
  } catch (error) {
    return errorResponse(error);
  }
}
