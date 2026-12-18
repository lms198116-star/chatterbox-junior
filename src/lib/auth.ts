import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { SessionUser } from './types';

const COOKIE_NAME = 'chatter_j_session';
const SECRET = process.env.SESSION_SECRET || 'chatterbox-junior-dev-secret-key';

function sign(payloadB64: string): string {
  return crypto.createHmac('sha256', SECRET).update(payloadB64).digest('base64url');
}

export function encodeSessionToken(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), 'utf-8').toString('base64url');
  const signature = sign(payload);
  return `${payload}.${signature}`;
}

export function decodeSessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = sign(payload);
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return decodeSessionToken(token);
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
