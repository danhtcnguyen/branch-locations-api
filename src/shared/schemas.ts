import { z } from 'zod';

export const locationInputSchema = z
  .object({
    locationName: z.string().trim().min(1, 'locationName is required'),
    city: z.string().trim().min(1, 'city is required'),
    state: z.string().trim().min(1, 'state is required'),
    country: z.string().trim().min(1, 'country is required'),
  })
  .strict();

export type LocationInputSchema = z.infer<typeof locationInputSchema>;
