import { Pool } from 'pg';
import { nanoid } from 'nanoid';
import { readFileSync } from 'node:fs';

function loadDotEnv() {
  try {
    const envText = readFileSync(new URL('../.env', import.meta.url), 'utf8');
    for (const line of envText.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const index = trimmed.indexOf('=');
      if (index === -1) continue;
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^"|"$/g, '');
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // .env is optional when environment variables are exported manually.
  }
}

loadDotEnv();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Create backend/.env or export DATABASE_URL before npm run dev.');
}

const pool = new Pool({
  connectionString: DATABASE_URL
});

export type User = {
  id: string;
  email: string;
  name?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Marker = {
  id: string;
  ownerId: string;
  teamId?: string | null;
  title: string;
  description?: string | null;
  anchorProvider: string;
  cloudAnchorId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  altitude?: number | null;
  heading?: number | null;
  horizontalAcc?: number | null;
  verticalAcc?: number | null;
  screenX?: number | null;
  screenY?: number | null;
  markerType: string;
  shareCode: string;
  status: string;
  expiresAt?: Date | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: Date | null;
};

function id(prefix: string) {
  return `${prefix}_${nanoid(18)}`;
}

function userFromRow(row: any): User | null {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function markerFromRow(row: any): Marker | null {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    teamId: row.team_id,
    title: row.title,
    description: row.description,
    anchorProvider: row.anchor_provider,
    cloudAnchorId: row.cloud_anchor_id,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    altitude: row.altitude === null ? null : Number(row.altitude),
    heading: row.heading === null ? null : Number(row.heading),
    horizontalAcc: row.horizontal_acc === null ? null : Number(row.horizontal_acc),
    verticalAcc: row.vertical_acc === null ? null : Number(row.vertical_acc),
    screenX: row.screen_x === null || row.screen_x === undefined ? null : Number(row.screen_x),
    screenY: row.screen_y === null || row.screen_y === undefined ? null : Number(row.screen_y),
    markerType: row.marker_type,
    shareCode: row.share_code,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function teamFromRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function logFromRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    markerId: row.marker_id,
    userId: row.user_id,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    success: row.success,
    createdAt: row.created_at
  };
}

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'MEMBER',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(user_id, team_id)
    );

    CREATE TABLE IF NOT EXISTS markers (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      team_id TEXT REFERENCES teams(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT,
      anchor_provider TEXT NOT NULL,
      cloud_anchor_id TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      altitude DOUBLE PRECISION,
      heading DOUBLE PRECISION,
      horizontal_acc DOUBLE PRECISION,
      vertical_acc DOUBLE PRECISION,
      screen_x DOUBLE PRECISION,
      screen_y DOUBLE PRECISION,
      marker_type TEXT NOT NULL DEFAULT 'CHEST',
      share_code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      deleted_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS resolve_logs (
      id TEXT PRIMARY KEY,
      marker_id TEXT NOT NULL REFERENCES markers(id) ON DELETE CASCADE,
      user_id TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      success BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    ALTER TABLE markers ADD COLUMN IF NOT EXISTS screen_x DOUBLE PRECISION;
    ALTER TABLE markers ADD COLUMN IF NOT EXISTS screen_y DOUBLE PRECISION;

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

export async function findUserById(userId: string) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
  return userFromRow(rows[0]);
}

export async function upsertUser(email: string, name?: string) {
  const { rows } = await pool.query(
    `INSERT INTO users (id, email, name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email)
     DO UPDATE SET name = COALESCE(EXCLUDED.name, users.name), updated_at = now()
     RETURNING *`,
    [id('usr'), email, name ?? null]
  );
  return userFromRow(rows[0])!;
}

export async function createTeam(name: string, userId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const teamId = id('team');
    const membershipId = id('mem');
    const teamResult = await client.query(
      'INSERT INTO teams (id, name) VALUES ($1, $2) RETURNING *',
      [teamId, name]
    );
    const membershipResult = await client.query(
      'INSERT INTO memberships (id, user_id, team_id, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [membershipId, userId, teamId, 'OWNER']
    );
    await client.query('COMMIT');
    return { ...teamFromRow(teamResult.rows[0]), memberships: membershipResult.rows };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function isTeamMember(userId: string, teamId: string) {
  const { rows } = await pool.query(
    'SELECT 1 FROM memberships WHERE user_id = $1 AND team_id = $2 LIMIT 1',
    [userId, teamId]
  );
  return rows.length > 0;
}

export async function shareCodeExists(shareCode: string) {
  const { rows } = await pool.query('SELECT 1 FROM markers WHERE share_code = $1 LIMIT 1', [shareCode]);
  return rows.length > 0;
}

export async function createMarker(data: any) {
  const { rows } = await pool.query(
    `INSERT INTO markers (
      id, owner_id, team_id, title, description, anchor_provider, cloud_anchor_id,
      latitude, longitude, altitude, heading, horizontal_acc, vertical_acc,
      screen_x, screen_y, marker_type, share_code, expires_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18
    ) RETURNING *`,
    [
      id('mrk'),
      data.ownerId,
      data.teamId ?? null,
      data.title,
      data.description ?? null,
      data.anchorProvider,
      data.cloudAnchorId ?? null,
      data.latitude ?? null,
      data.longitude ?? null,
      data.altitude ?? null,
      data.heading ?? null,
      data.horizontalAcc ?? null,
      data.verticalAcc ?? null,
      data.screenX ?? null,
      data.screenY ?? null,
      data.markerType ?? 'CHEST',
      data.shareCode,
      data.expiresAt ?? null
    ]
  );
  return markerFromRow(rows[0])!;
}

export async function listMarkersByOwner(ownerId: string) {
  const { rows } = await pool.query(
    `SELECT * FROM markers
     WHERE owner_id = $1 AND deleted_at IS NULL
     ORDER BY created_at DESC
     LIMIT 100`,
    [ownerId]
  );
  return rows.map(markerFromRow);
}

export async function findMarkerById(markerId: string) {
  const { rows } = await pool.query('SELECT * FROM markers WHERE id = $1', [markerId]);
  return markerFromRow(rows[0]);
}

export async function findMarkerByShareCode(shareCode: string) {
  const { rows } = await pool.query('SELECT * FROM markers WHERE share_code = $1', [shareCode]);
  return markerFromRow(rows[0]);
}

export async function expireMarker(markerId: string) {
  const { rows } = await pool.query(
    `UPDATE markers SET status = 'EXPIRED', updated_at = now() WHERE id = $1 RETURNING *`,
    [markerId]
  );
  return markerFromRow(rows[0]);
}

export async function updateMarker(markerId: string, data: any) {
  const current = await findMarkerById(markerId);
  if (!current) return null;

  const { rows } = await pool.query(
    `UPDATE markers SET
      title = $2,
      description = $3,
      marker_type = $4,
      expires_at = $5,
      updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [
      markerId,
      data.title ?? current.title,
      data.description === undefined ? current.description : data.description,
      data.markerType ?? current.markerType,
      data.expiresAt === undefined ? current.expiresAt : data.expiresAt
    ]
  );
  return markerFromRow(rows[0]);
}

export async function softDeleteMarker(markerId: string) {
  const { rows } = await pool.query(
    `UPDATE markers SET status = 'DELETED', deleted_at = now(), updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [markerId]
  );
  return markerFromRow(rows[0]);
}

export async function createResolveLog(data: any) {
  const { rows } = await pool.query(
    `INSERT INTO resolve_logs (id, marker_id, latitude, longitude, success)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [id('log'), data.markerId, data.latitude ?? null, data.longitude ?? null, data.success ?? false]
  );
  return logFromRow(rows[0]);
}

export async function createAuditEvent(data: any) {
  const { rows } = await pool.query(
    `INSERT INTO audit_events (id, actor_id, action, entity, entity_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [id('aud'), data.actorId ?? null, data.action, data.entity, data.entityId ?? null, data.metadata ?? null]
  );
  return rows[0];
}
