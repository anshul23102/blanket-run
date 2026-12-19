// DynamoDB ChatStore for the Telegram bot (same BlanketRun table).
//
//   TGCHAT#<chatKey> / LINK      shelterId                         ttl 180 days (refreshed on /start)
//   TGCHAT#<chatKey> / SESSION   pending confirm card or follow-up ttl 30 minutes
//   TGUPD#<update_id> / SEEN     dedupe of Telegram retries       ttl 2 days
//   TGCHAT#<chatKey> / CNT#<name> hourly counters (rate limits, bad /start tries)  ttl set on write
//
// chatKey is a peppered SHA-256 of the chat id (telegram.ts chatKey): the raw chat id is never
// stored. A follow-up session keeps the partial message text so the next reply can complete it;
// it lives at most 30 minutes (checked on read as well, since DynamoDB TTL deletes lazily).
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { ChatStore, Session } from './telegram.js';

export const LINK_TTL_S = 180 * 86_400;
export const SESSION_TTL_S = 30 * 60;
export const UPDATE_TTL_S = 2 * 86_400;

export function createDynamoChatStore(client: DynamoDBDocumentClient, table: string, now: () => Date = () => new Date()): ChatStore {
  const pk = (k: string) => `TGCHAT#${k}`;
  const nowS = () => Math.floor(now().getTime() / 1000);
  const live = (item: Record<string, unknown> | undefined) =>
    item && (typeof item.ttl !== 'number' || item.ttl > nowS()) ? item : undefined;

  return {
    async getShelter(k) {
      const r = await client.send(new GetCommand({ TableName: table, Key: { PK: pk(k), SK: 'LINK' } }));
      const item = live(r.Item);
      return typeof item?.shelterId === 'string' ? item.shelterId : null;
    },
    async setShelter(k, shelterId) {
      await client.send(new PutCommand({
        TableName: table,
        Item: { PK: pk(k), SK: 'LINK', entity: 'tg_link', shelterId, ttl: nowS() + LINK_TTL_S },
      }));
    },
    async getSession(k) {
      const r = await client.send(new GetCommand({ TableName: table, Key: { PK: pk(k), SK: 'SESSION' }, ConsistentRead: true }));
      const item = live(r.Item);
      return item?.session ? (item.session as Session) : null;
    },
    async setSession(k, s) {
      if (!s) {
        await client.send(new DeleteCommand({ TableName: table, Key: { PK: pk(k), SK: 'SESSION' } }));
        return;
      }
      await client.send(new PutCommand({
        TableName: table,
        Item: { PK: pk(k), SK: 'SESSION', entity: 'tg_session', session: s, ttl: nowS() + SESSION_TTL_S },
      }));
    },
    async getCount(k, name) {
      const r = await client.send(new GetCommand({ TableName: table, Key: { PK: pk(k), SK: `CNT#${name}` }, ConsistentRead: true }));
      const item = live(r.Item);
      return typeof item?.n === 'number' ? item.n : 0;
    },
    async addCount(k, name, ttlSeconds) {
      const r = await client.send(new UpdateCommand({
        TableName: table, Key: { PK: pk(k), SK: `CNT#${name}` },
        UpdateExpression: 'SET entity = :e, #ttl = :ttl ADD n :one',
        ExpressionAttributeNames: { '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':e': 'tg_counter', ':ttl': nowS() + ttlSeconds, ':one': 1 },
        ReturnValues: 'UPDATED_NEW',
      }));
      return Number(r.Attributes?.n ?? 1);
    },
    async seenUpdate(updateId) {
      try {
        await client.send(new PutCommand({
          TableName: table,
          Item: { PK: `TGUPD#${updateId}`, SK: 'SEEN', entity: 'tg_update', ttl: nowS() + UPDATE_TTL_S },
          ConditionExpression: 'attribute_not_exists(PK)',
        }));
        return false;
      } catch (e) {
        if ((e as Error).name === 'ConditionalCheckFailedException') return true;
        throw e;
      }
    },
  };
}
