import React from 'react';
import InnovartDashboard from '@/components/InnovartDashboard';
import { requireAuthenticatedAdmin } from '@/app/actions/auth';
import { getFinancialWorkspace } from '@/app/actions/finanzas';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const admin = await requireAuthenticatedAdmin();
  const workspace = await getFinancialWorkspace();

  return (
    <InnovartDashboard
      initialWorkspace={workspace}
      adminNombre={admin.nombre}
    />
  );
}
