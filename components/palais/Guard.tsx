'use client';

import { Component, type ReactNode } from 'react';

/** Whatever breaks in the 3D (its code not arriving, the graphics card refusing) stays there: the page goes on. */
export class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(e: unknown) {
    console.error('palais', e);
    this.props.onFail();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
