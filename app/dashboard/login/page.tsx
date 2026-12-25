import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/dashboard/LoginForm';
import { Paper } from '@/components/dashboard/Paper';
import { hasSession } from '@/lib/analytics/guard';

export default async function DashboardLoginPage() {
  if (await hasSession()) redirect('/dashboard');
  return (
    <main className="register register-door">
      <Paper>
        <h1>Les visites du palais</h1>
        <LoginForm />
      </Paper>
    </main>
  );
}
