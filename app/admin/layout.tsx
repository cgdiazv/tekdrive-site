import type { Metadata } from 'next';
import { ReactNode } from 'react';
import AdminShell from '@/components/admin/AdminShell';

export const metadata: Metadata = {
  title: 'Portal Admin | Tekdrive Rent a Car',
  description: 'Administración de vehículos, reservaciones y usuarios de Tekdrive Rent a Car.',
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
