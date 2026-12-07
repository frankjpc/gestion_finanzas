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

interface ConfiguredUser {
  username: string;
  password: string;
}

function getConfiguredAdmins(): ConfiguredUser[] {
  const rawList = (process.env.ADMIN_USERS || '').trim();
  const fallbackPassword = (process.env.ADMIN_PASSWORD || '').trim();

  if (!rawList) return [];

  const users: ConfiguredUser[] = [];
  for (const entry of rawList.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx !== -1) {
      const u = trimmed.slice(0, colonIdx).trim();
      const p = trimmed.slice(colonIdx + 1);
      if (u && p) users.push({ username: u, password: p });
    } else if (fallbackPassword) {
      users.push({ username: trimmed, password: fallbackPassword });
    }
  }

  return users;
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
  const usernameInput = String(formData.get('username') || '').trim();
  const passwordInput = String(formData.get('password') || '');

  if (!usernameInput || !passwordInput) {
    return {
      success: false,
      error: 'Ingresa tu nombre de usuario y contraseña.',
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

  const admins = getConfiguredAdmins();
  if (admins.length === 0 || !process.env.AUTH_SECRET) {
    return {
      success: false,
      error: 'Falta configurar ADMIN_USERS y AUTH_SECRET en el archivo .env del servidor.',
    };
  }

  let matchedAdmin: ConfiguredUser | null = null;
  for (const candidate of admins) {
    const userOk = await timingSafeEqualStrings(
      candidate.username.toLowerCase(),
      usernameInput.toLowerCase()
    );
    const passOk = await timingSafeEqualStrings(candidate.password, passwordInput);
    if (userOk && passOk) {
      matchedAdmin = candidate;
    }
  }

  if (!matchedAdmin) {
    recordFailedLogin(clientKey);
    return {
      success: false,
      error: 'Usuario o contraseña incorrectos.',
    };
  }

  clearFailedLogins(clientKey);

  const token = await createSessionToken({
    username: matchedAdmin.username.toLowerCase(),
    nombre: matchedAdmin.username,
  });

  const cookieStore = await cookies();
  cookieStore.delete(LEGACY_SESSION_COOKIE);
  // Cookie estricta de sesión (sin maxAge persistente de varios días: al cerrar navegador pide Login)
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

  // Verificar que el usuario siga activo dentro de ADMIN_USERS en .env
  const admins = getConfiguredAdmins();
  const activeAdmin = admins.find(
    (a) => a.username.toLowerCase() === session.username.toLowerCase()
  );

  if (!activeAdmin) {
    redirect('/login');
  }

  return {
    username: activeAdmin.username.toLowerCase(),
    nombre: activeAdmin.username,
  };
}
