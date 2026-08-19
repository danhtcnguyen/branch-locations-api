import { ValidationError } from './errors';

export function parseJsonBody(body: string | undefined): unknown {
  try {
    return JSON.parse(body ?? '{}');
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }
}
