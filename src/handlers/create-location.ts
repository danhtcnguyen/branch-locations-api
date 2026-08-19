import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { locationInputSchema } from '../shared/schemas';
import { geocode } from '../shared/nominatim-client';
import { putLocation } from '../shared/locations-repository';
import { created, errorResponse } from '../shared/http';
import { ValidationError } from '../shared/errors';
import { LocationItem } from '../shared/types';
import { parseJsonBody } from '../shared/parse-body';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const parsed = locationInputSchema.safeParse(parseJsonBody(event.body));
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const input = parsed.data;

    const { latitude, longitude } = await geocode({
      city: input.city,
      state: input.state,
      country: input.country,
    });

    const now = new Date().toISOString();
    const item: LocationItem = {
      locationId: randomUUID(),
      locationName: input.locationName,
      city: input.city,
      state: input.state,
      country: input.country,
      latitude,
      longitude,
      createdAt: now,
      updatedAt: now,
    };

    await putLocation(item);

    return created(item);
  } catch (error) {
    return errorResponse(error);
  }
}
