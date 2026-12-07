const WINDOW_MS = 5 * 60 * 1000; // Ventana de 5 minutos
const MAX_FAILED_ATTEMPTS = 5;

interface AttemptRecord {
  count: number;
  resetAt: number;
}

const attemptsByKey = new Map<string, AttemptRecord>();

export function checkLoginRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const record = attemptsByKey.get(clientKey);

  if (!record || now >= record.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(clientKey: string): void {
  const now = Date.now();
  const existing = attemptsByKey.get(clientKey);

  if (!existing || now >= existing.resetAt) {
    attemptsByKey.set(clientKey, {
      count: 1,
      resetAt: now + WINDOW_MS,
    });
  } else {
    existing.count += 1;
  }

  // Limpieza oportunista de entradas expiradas
  if (attemptsByKey.size > 500) {
    for (const [k, v] of attemptsByKey.entries()) {
      if (now >= v.resetAt) attemptsByKey.delete(k);
    }
  }
}

export function clearFailedLogins(clientKey: string): void {
  attemptsByKey.delete(clientKey);
}
