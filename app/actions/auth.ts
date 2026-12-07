'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ADMIN_SESSION_COOKIE,
  LEGACY_SESSION_COOKIE,
  createSessionToken,
  timingSafeEqualStrings,
  verifySessionToken,
} from '@/lib/auth/session';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from '@/lib/auth/rate-limit';

export interface AuthActionResult {
  success: boolean;
  error?: string;
}

function formatDisplayName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N} .'-]/gu, '')
    .slice(0, 40);

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((word) =>
      word.length > 0 ? word[0].toUpperCase() + word.slice(1) : ''
    )
    .join(' ');
}

function getExpectedPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

async function getClientIpKey(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return hdrs.get('x-real-ip') || 'local-client';
}

export async function loginAdminAction(formData: FormData): Promise<AuthActionResult> {
  const rawName = String(formData.get('username') || '');
  const passwordInput = String(formData.get('password') || '');
  const displayName = formatDisplayName(rawName);

  if (!displayName || displayName.length < 2) {
    return {
      success: false,
      error: 'Ingresa tu nombre (mínimo 2 caracteres) para continuar.',
    };
  }

  if (!passwordInput) {
    return {
      success: false,
      error: 'Ingresa la contraseña de acceso.',
    };
  }

  const clientKey = await getClientIpKey();
  const rateStatus = checkLoginRateLimit(clientKey);
  if (!rateStatus.allowed) {
    return {
      success: false,
      error: `Demasiados intentos fallidos. Espera ${rateStatus.retryAfterSeconds}s antes de volver a intentar.`,
    };
  }

  const expectedPassword = getExpectedPassword();
  if (!expectedPassword || !process.env.AUTH_SECRET) {
    return {
      success: false,
      error: 'Falta configurar ADMIN_PASSWORD y AUTH_SECRET en el archivo .env del servidor.',
    };
  }

  const passOk = await timingSafeEqualStrings(expectedPassword, passwordInput);
  if (!passOk) {
    recordFailedLogin(clientKey);
    return {
      success: false,
      error: 'Contraseña incorrecta. Inténtalo de nuevo.',
    };
  }

  clearFailedLogins(clientKey);

  const token = await createSessionToken({
    username: displayName.toLowerCase(),
    nombre: displayName,
  });

  const cookieStore = await cookies();
  cookieStore.delete(LEGACY_SESSION_COOKIE);
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });

  return { success: true };
}

export async function logoutAdminAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  cookieStore.delete(LEGACY_SESSION_COOKIE);
  redirect('/login');
}

export async function requireAuthenticatedAdmin(): Promise<{
  username: string;
  nombre: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    redirect('/login');
  }

  return {
    username: session.username,
    nombre: session.nombre,
  };
}
