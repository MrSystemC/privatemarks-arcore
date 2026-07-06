import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { initDb, upsertUser, createTeam, isTeamMember, shareCodeExists, createMarker, listMarkersByOwner, findMarkerByShareCode, findMarkerById, expireMarker, updateMarker as updateMarkerRow, softDeleteMarker, createResolveLog, createAuditEvent } from './db.js';
import { requireUser } from './auth.js';
import { createShareCode } from './shareCode.js';

const app = Fastify({ logger: true });

await app.register(helmet);
await app.register(cors, { origin: true });

const DevLoginSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80).optional()
});

const CreateMarkerSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
  anchorProvider: z.enum(['ARCORE_CLOUD_ANCHOR', 'ARCORE_GEOSPATIAL', 'ARKIT_GEO_ANCHOR', 'LOCAL_TEST']),
  cloudAnchorId: z.string().min(1).max(512).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  altitude: z.number().optional(),
  heading: z.number().optional(),
  horizontalAcc: z.number().optional(),
  verticalAcc: z.number().optional(),
  screenX: z.number().min(0).max(1).optional(),
  screenY: z.number().min(0).max(1).optional(),
  markerType: z.enum(['CHEST', 'RED_DOT', 'ARROW', 'TEXT', 'SERVICE_POINT']).default('CHEST'),
  teamId: z.string().optional(),
  expiresAt: z.string().datetime().optional()
}).superRefine((data, ctx) => {
  if ((data.latitude === undefined) !== (data.longitude === undefined)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'latitude and longitude must be provided together',
      path: ['latitude']
    });
  }
});

const UpdateMarkerSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  markerType: z.enum(['CHEST', 'RED_DOT', 'ARROW', 'TEXT', 'SERVICE_POINT']).optional(),
  expiresAt: z.string().datetime().nullable().optional()
});

const ResolveLogSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  success: z.boolean().default(false)
});

const IdParamsSchema = z.object({ id: z.string().min(1) });
const ShareCodeParamsSchema = z.object({ shareCode: z.string().min(4).max(12) });

async function assertCanUseTeam(userId: string, teamId?: string) {
  if (!teamId) return;

  const membership = await isTeamMember(userId, teamId);

  if (!membership) {
    throw Object.assign(new Error('Team not found or access denied'), { statusCode: 403 });
  }
}

async function createUniqueShareCode() {
  for (let i = 0; i < 10; i++) {
    const shareCode = createShareCode();
    const exists = await shareCodeExists(shareCode);
    if (!exists) return shareCode;
  }
  throw Object.assign(new Error('Unable to generate unique share code'), { statusCode: 500 });
}


async function sendPublicFile(reply: any, fileName: string, contentType: string) {
  const file = await readFile(new URL(`../public/${fileName}`, import.meta.url), 'utf8');
  return reply.header('content-type', contentType).send(file);
}

app.get('/', async (_request, reply) => sendPublicFile(reply, 'index.html', 'text/html; charset=utf-8'));
app.get('/style.css', async (_request, reply) => sendPublicFile(reply, 'style.css', 'text/css; charset=utf-8'));
app.get('/app.js', async (_request, reply) => sendPublicFile(reply, 'app.js', 'application/javascript; charset=utf-8'));
app.get('/viewer', async (_request, reply) => sendPublicFile(reply, 'viewer.html', 'text/html; charset=utf-8'));
app.get('/viewer.js', async (_request, reply) => sendPublicFile(reply, 'viewer.js', 'application/javascript; charset=utf-8'));
app.get('/manifest.webmanifest', async (_request, reply) => sendPublicFile(reply, 'manifest.webmanifest', 'application/manifest+json; charset=utf-8'));
app.get('/sw.js', async (_request, reply) => sendPublicFile(reply, 'sw.js', 'application/javascript; charset=utf-8'));
app.get('/offline.html', async (_request, reply) => sendPublicFile(reply, 'offline.html', 'text/html; charset=utf-8'));
app.get('/privacy.html', async (_request, reply) => sendPublicFile(reply, 'privacy.html', 'text/html; charset=utf-8'));
app.get('/terms.html', async (_request, reply) => sendPublicFile(reply, 'terms.html', 'text/html; charset=utf-8'));
app.get('/icons/icon-192.svg', async (_request, reply) => sendPublicFile(reply, 'icons/icon-192.svg', 'image/svg+xml; charset=utf-8'));
app.get('/icons/icon-512.svg', async (_request, reply) => sendPublicFile(reply, 'icons/icon-512.svg', 'image/svg+xml; charset=utf-8'));

app.get('/network-info', async (request) => {
  const port = Number(process.env.PORT ?? 3000);
  const hostHeader = request.headers.host ?? `127.0.0.1:${port}`;
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .filter((item) => item.family === 'IPv4' && !item.internal)
    .map((item) => item.address);

  const uniqueAddresses = Array.from(new Set(addresses));
  return {
    hostHeader,
    port,
    localUrl: `http://${hostHeader}`,
    viewerUrl: `http://${hostHeader}/viewer`,
    lanUrls: uniqueAddresses.map((address) => `http://${address}:${port}`),
    lanViewerUrls: uniqueAddresses.map((address) => `http://${address}:${port}/viewer`)
  };
});

app.get('/health', async () => ({ ok: true, service: 'privatemarks-backend' }));

app.post('/auth/dev-login', async (request, reply) => {
  const body = DevLoginSchema.parse(request.body);

  const user = await upsertUser(body.email, body.name);

  return reply.send({ token: user.id, user });
});

app.post('/teams', async (request, reply) => {
  const user = await requireUser(request);
  const schema = z.object({ name: z.string().min(1).max(100) });
  const body = schema.parse(request.body);

  const team = await createTeam(body.name, user.id);

  return reply.code(201).send({ team });
});

app.get('/markers/me', async (request, reply) => {
  const user = await requireUser(request);

  const markers = await listMarkersByOwner(user.id);

  return reply.send({ markers });
});

app.post('/markers', async (request, reply) => {
  const user = await requireUser(request);
  const body = CreateMarkerSchema.parse(request.body);
  await assertCanUseTeam(user.id, body.teamId);

  const shareCode = await createUniqueShareCode();

  const marker = await createMarker({
    ownerId: user.id,
    teamId: body.teamId,
    title: body.title,
    description: body.description,
    anchorProvider: body.anchorProvider,
    cloudAnchorId: body.cloudAnchorId,
    latitude: body.latitude,
    longitude: body.longitude,
    altitude: body.altitude,
    heading: body.heading,
    horizontalAcc: body.horizontalAcc,
    verticalAcc: body.verticalAcc,
    screenX: body.screenX,
    screenY: body.screenY,
    markerType: body.markerType,
    shareCode,
    expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined
  });

  await createAuditEvent({ actorId: user.id, action: 'MARKER_CREATED', entity: 'Marker', entityId: marker.id });

  return reply.code(201).send({ id: marker.id, shareCode, marker });
});

app.get('/markers/by-code/:shareCode', async (request, reply) => {
  const params = ShareCodeParamsSchema.parse(request.params);

  const marker = await findMarkerByShareCode(params.shareCode);
  if (!marker || marker.status !== 'ACTIVE' || marker.deletedAt) {
    return reply.code(404).send({ error: 'Marker not found' });
  }

  if (marker.expiresAt && marker.expiresAt.getTime() < Date.now()) {
    await expireMarker(marker.id);
    return reply.code(410).send({ error: 'Marker expired' });
  }

  return reply.send({ marker });
});

app.get('/markers/:id', async (request, reply) => {
  const user = await requireUser(request);
  const params = IdParamsSchema.parse(request.params);

  const marker = await findMarkerById(params.id);
  if (!marker || marker.ownerId !== user.id || marker.deletedAt) {
    return reply.code(404).send({ error: 'Marker not found' });
  }

  return reply.send({ marker });
});

app.patch('/markers/:id', async (request, reply) => {
  const user = await requireUser(request);
  const params = IdParamsSchema.parse(request.params);
  const body = UpdateMarkerSchema.parse(request.body);

  const marker = await findMarkerById(params.id);
  if (!marker || marker.ownerId !== user.id || marker.deletedAt) {
    return reply.code(404).send({ error: 'Marker not found' });
  }

  const updated = await updateMarkerRow(marker.id, {
    title: body.title,
    description: body.description,
    markerType: body.markerType,
    expiresAt: body.expiresAt === undefined ? undefined : body.expiresAt === null ? null : new Date(body.expiresAt)
  });

  await createAuditEvent({ actorId: user.id, action: 'MARKER_UPDATED', entity: 'Marker', entityId: marker.id });

  return reply.send({ marker: updated });
});

app.post('/markers/:id/resolve-log', async (request, reply) => {
  const params = IdParamsSchema.parse(request.params);
  const body = ResolveLogSchema.parse(request.body);

  const marker = await findMarkerById(params.id);
  if (!marker || marker.status !== 'ACTIVE') {
    return reply.code(404).send({ error: 'Marker not found' });
  }

  const log = await createResolveLog({
    markerId: marker.id,
    latitude: body.latitude,
    longitude: body.longitude,
    success: body.success
  });

  return reply.code(201).send({ log });
});

app.delete('/markers/:id', async (request, reply) => {
  const user = await requireUser(request);
  const params = IdParamsSchema.parse(request.params);

  const marker = await findMarkerById(params.id);
  if (!marker || marker.ownerId !== user.id) {
    return reply.code(404).send({ error: 'Marker not found' });
  }

  const updated = await softDeleteMarker(marker.id);

  await createAuditEvent({ actorId: user.id, action: 'MARKER_DELETED', entity: 'Marker', entityId: marker.id });

  return reply.send({ marker: updated });
});

app.setErrorHandler((error, request, reply) => {
  const statusCode = (error as any).statusCode ?? 400;
  request.log.error(error);

  if (error instanceof z.ZodError) {
    return reply.code(400).send({ error: 'Validation error', issues: error.issues });
  }

  reply.code(statusCode).send({ error: error instanceof Error ? error.message : 'Unknown error' });
});

const port = Number(process.env.PORT ?? 3000);
await initDb();
await app.listen({ port, host: '0.0.0.0' });
