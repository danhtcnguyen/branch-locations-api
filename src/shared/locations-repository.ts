import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import { LocationItem } from './types';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

function tableName(): string {
  const name = process.env.TABLE_NAME;
  if (!name) {
    throw new Error('TABLE_NAME environment variable is not set');
  }
  return name;
}

export async function putLocation(item: LocationItem): Promise<void> {
  await client.send(
    new PutCommand({
      TableName: tableName(),
      Item: item,
    }),
  );
}

export async function getLocation(locationId: string): Promise<LocationItem | undefined> {
  const result = await client.send(
    new GetCommand({
      TableName: tableName(),
      Key: { locationId },
    }),
  );
  return result.Item as LocationItem | undefined;
}

export async function listLocations(): Promise<LocationItem[]> {
  const result = await client.send(
    new ScanCommand({
      TableName: tableName(),
    }),
  );
  return (result.Items ?? []) as LocationItem[];
}
