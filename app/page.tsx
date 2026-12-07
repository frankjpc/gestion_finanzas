import React from 'react';
import InnovartDashboard from '@/components/InnovartDashboard';
import { requireAuthenticatedAdmin } from '@/app/actions/auth';
import { getFinancialDataset } from '@/app/actions/finanzas';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const admin = await requireAuthenticatedAdmin();
  const dataset = await getFinancialDataset();

  return (
    <InnovartDashboard
      initialDataset={dataset}
      adminNombre={admin.nombre}
    />
  );
}
