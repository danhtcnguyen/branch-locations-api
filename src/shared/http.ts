import { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { ApiError } from './errors';

const headers = { 'Content-Type': 'application/json' };

export function ok(body: unknown): APIGatewayProxyStructuredResultV2 {
  return { statusCode: 200, headers, body: JSON.stringify(body) };
}

export function created(body: unknown): APIGatewayProxyStructuredResultV2 {
  return { statusCode: 201, headers, body: JSON.stringify(body) };
}

export function errorResponse(error: unknown): APIGatewayProxyStructuredResultV2 {
  if (error instanceof ApiError) {
    return {
      statusCode: error.statusCode,
      headers,
      body: JSON.stringify({ error: { code: error.code, message: error.message } }),
    };
  }

  console.error('Unexpected error', error);
  return {
    statusCode: 500,
    headers,
    body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } }),
  };
}
