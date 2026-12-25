import type { ReactNode } from 'react';
import '@/components/dashboard/register.css';

export const metadata = {
  title: 'Les visites du palais',
  robots: { index: false, follow: false }
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}
