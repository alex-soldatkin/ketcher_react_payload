'use client';

import dynamic from 'next/dynamic';
import React, { forwardRef } from 'react';

const KetcherWrapperConstructor = dynamic(
  () => import('./KetcherWrapper').then((mod) => mod.KetcherWrapper),
  { ssr: false }
);

// We need to forward refs correctly through the dynamic component
export const KetcherLoader = forwardRef((props: any, ref) => {
  return <KetcherWrapperConstructor {...props} ref={ref} />;
});

KetcherLoader.displayName = 'KetcherLoader';
