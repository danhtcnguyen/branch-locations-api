import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getLocation } from '../shared/locations-repository';
import { ok, errorResponse } from '../shared/http';
import { NotFoundError, ValidationError } from '../shared/errors';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const locationId = event.pathParameters?.locationId;
    if (!locationId) {
      throw new ValidationError('locationId path parameter is required');
    }

    const item = await getLocation(locationId);
    if (!item) {
      throw new NotFoundError(`No location found with id ${locationId}`);
    }

    return ok(item);
  } catch (error) {
    return errorResponse(error);
  }
}
