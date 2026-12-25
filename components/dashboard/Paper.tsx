import type { ReactNode } from 'react';

/** Paper dyed with indigo between two rollers of lacquer, as the letter and the projects of the palace. */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="register-sheet">
      <span className="register-roller" aria-hidden="true" />
      <div className="register-paper">{children}</div>
      <span className="register-roller" aria-hidden="true" />
    </div>
  );
}
