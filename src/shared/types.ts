export interface LocationItem {
  locationId: string;
  locationName: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

export interface LocationInput {
  locationName: string;
  city: string;
  state: string;
  country: string;
}
