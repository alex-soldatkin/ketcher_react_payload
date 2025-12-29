'use client';

import dynamic from 'next/dynamic';
import type { KetcherStandaloneRef, KetcherStandaloneWrapperProps } from '../KetcherStandaloneWrapper';

/**
 * Dynamic loader for KetcherStandaloneWrapper to handle SSR in Next.js
 */
export const KetcherStandaloneLoader = dynamic<KetcherStandaloneWrapperProps & { ref?: React.Ref<KetcherStandaloneRef> }>(
  () => import('../KetcherStandaloneWrapper').then(mod => mod.KetcherStandaloneWrapper),
  { 
    ssr: false,
    loading: () => (
      <div style={{ 
        height: '600px', 
        width: '100%', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        backgroundColor: '#f5f5f5',
        border: '1px solid #ccc',
        borderRadius: '4px',
      }}>
        Loading Ketcher Editor...
      </div>
    )
  }
);
