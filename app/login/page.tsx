import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminLoginScreen from '@/components/AdminLoginScreen';
import { ADMIN_SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (session) {
    redirect('/');
  }

  return <AdminLoginScreen />;
}
