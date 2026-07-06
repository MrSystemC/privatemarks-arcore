import type { FastifyRequest } from 'fastify';
import { findUserById } from './db.js';

export async function requireUser(request: FastifyRequest) {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw Object.assign(new Error('Authorization header is required'), { statusCode: 401 });
  }

  const userId = header.replace('Bearer ', '').trim();
  const user = await findUserById(userId);
  if (!user) {
    throw Object.assign(new Error('User not found'), { statusCode: 401 });
  }

  return user;
}
