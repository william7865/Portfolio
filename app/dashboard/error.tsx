'use client';

import { Paper } from '@/components/dashboard/Paper';

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main className="register register-door">
      <Paper>
        <h1>Les visites du palais</h1>
        <p role="alert">Impossible de lire les visites pour le moment. Le site, lui, n’est pas touché.</p>
        <button type="button" onClick={reset}>
          Réessayer
        </button>
      </Paper>
    </main>
  );
}
