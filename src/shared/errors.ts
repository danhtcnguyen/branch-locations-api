export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ValidationError extends ApiError {
  constructor(message: string) {
    super(400, 'VALIDATION_ERROR', message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends ApiError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class NominatimNoMatchError extends ApiError {
  constructor(message = 'No location match found for the given city/state/country') {
    super(422, 'GEOCODE_NO_MATCH', message);
    this.name = 'NominatimNoMatchError';
  }
}

export class NominatimUpstreamError extends ApiError {
  constructor(message = 'Failed to reach the geocoding service') {
    super(502, 'GEOCODE_UPSTREAM_ERROR', message);
    this.name = 'NominatimUpstreamError';
  }
}
