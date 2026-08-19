# branch-locations-api

A serverless REST API for storing and querying branch locations, with geocoding via the
[OpenStreetMap Nominatim](https://nominatim.org/) API. Built with TypeScript and the AWS CDK.

## Architecture

```
Client
  │
  ▼
API Gateway (HTTP API)
  │
  ├─ POST   /locations              ──▶ CreateLocationFunction  ──▶┐
  ├─ PUT    /locations/{locationId} ──▶ UpdateLocationFunction  ──▶┤
  ├─ GET    /locations/{locationId} ──▶ GetLocationFunction     ──▶┼─▶ DynamoDB "Locations" table
  └─ GET    /locations              ──▶ ListLocationsFunction   ──▶┘
                                              │
                              (create/update only)
                                              ▼
                              Nominatim (OpenStreetMap) geocoding API
```

## API reference

All responses are `application/json`. Errors use the envelope:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "city is required" } }
```

| Method | Path | Request body | Success | Errors |
|---|---|---|---|---|
| `POST` | `/locations` | `{ locationName, city, state, country }` | `201` + location record | `400`, `422`, `502`, `500` |
| `PUT` | `/locations/{locationId}` | `{ locationName, city, state, country }` | `200` + updated record | `400`, `404`, `422`, `502`, `500` |
| `GET` | `/locations/{locationId}` | — | `200` + record | `404` |
| `GET` | `/locations` | — | `200` `{ items: [...], count }` | `500` |

## Data model

```ts
type LocationItem = {
  locationId: string;   // UUID v4, server-generated
  locationName: string;
  city: string;
  state: string;
  country: string;
  latitude: number;     // from Nominatim, never client-supplied
  longitude: number;    // from Nominatim, never client-supplied
  createdAt: string;    // ISO 8601, immutable
  updatedAt: string;    // ISO 8601, refreshed on every update
};
```

## Prerequisites

- Node.js 20+ and npm
- An AWS account and credentials configured locally (`aws configure`)
- AWS CDK CLI (`npx cdk`, no global install required — already a dev dependency here)

## Setup, deploy, test

```bash
npm install

# type-check + unit tests + CDK infra assertion tests
npm test

# sanity-check the CloudFormation synthesis without touching AWS
npx cdk synth

# first time only, per account/region
npx cdk bootstrap

# deploy — creates the DynamoDB table, 4 Lambda functions, and HTTP API
npx cdk deploy
```

`cdk deploy` prints an `ApiUrl` output — that's the base URL for the commands below.

## Manual verification (curl)

```bash
API_URL="<paste the ApiUrl output here>"

# create
curl -s -X POST "$API_URL/locations" \
  -H 'Content-Type: application/json' \
  -d '{"locationName":"Dallas Branch","city":"Dallas","state":"Texas","country":"United States"}'

# get (substitute the locationId returned above)
curl -s "$API_URL/locations/<locationId>"

# update
curl -s -X PUT "$API_URL/locations/<locationId>" \
  -H 'Content-Type: application/json' \
  -d '{"locationName":"Dallas HQ","city":"Dallas","state":"Texas","country":"United States"}'

# list
curl -s "$API_URL/locations"

# deliberate failure case — unresolvable city, expect 422
curl -s -X POST "$API_URL/locations" \
  -H 'Content-Type: application/json' \
  -d '{"locationName":"Nowhere Branch","city":"Nonexistentville","state":"Nowhere","country":"Nowhereland"}'
```

Call these one at a time — Nominatim's usage policy (no API key) caps anonymous usage at roughly
1 request/second.

## how I'd productionize this

- **Authentication/authorization** — add authentication on the HTTP API (JWT authorizer, etc.)
- **Pagination for `GET /locations`** — there are various pagination strategies that can be implemented via DynamoDB
- **Cache** — add a geocode result cache (keyed by city/state/country) to cut
  duplicate lookups
- **Observability** — X-Ray tracing, Lambda Powertools logging, Cloudwatch alarms, etc.
- **CI/CD** — GitHub Actions running lint/test/`cdk synth` on PRs, `cdk deploy` on merge to main
- **Multi-environment support** — dev/staging/prod
- **WAF** — attach AWS WAF to the API Gateway
- **DynamoDB durability** — enable point-in-time recovery and switch the removal policy from
  `DESTROY` to `RETAIN` before any real data is stored.
