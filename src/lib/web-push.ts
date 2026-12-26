import webpush from 'web-push';
import type { AppDatabase } from './types';

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  try {
    webpush.setVapidDetails('mailto:admin@chatterboxjunior.app', pub, priv);
    vapidConfigured = true;
    return true;
  } catch {
    return false;
  }
}

export async function sendPushToTarget(
  db: AppDatabase,
  studentId: string,
  targetRole: 'student' | 'parent',
  payload: { title: string; body: string; url: string; tag?: string },
): Promise<boolean> {
  if (!ensureVapidConfigured()) return false;
  const subs = (db.pushSubscriptions || []).filter(
    (s) => s.studentId === studentId && s.role === targetRole,
  );
  if (subs.length === 0) return false;

  const expiredEndpoints = new Set<string>();
  const jsonPayload = JSON.stringify(payload);

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          jsonPayload,
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.add(sub.endpoint);
        }
      }
    }),
  );

  if (expiredEndpoints.size > 0 && db.pushSubscriptions) {
    db.pushSubscriptions = db.pushSubscriptions.filter(
      (s) => !expiredEndpoints.has(s.endpoint),
    );
    return true;
  }
  return false;
}
