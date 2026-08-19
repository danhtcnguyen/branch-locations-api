import { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { listLocations } from '../shared/locations-repository';
import { ok, errorResponse } from '../shared/http';

export async function handler(): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const items = await listLocations();
    return ok({ items, count: items.length });
  } catch (error) {
    return errorResponse(error);
  }
}
