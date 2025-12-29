'use client';

// Import resilience layer first to ensure it runs before Ketcher imports
import './utils/resilience';

import 'ketcher-react/dist/index.css';
import 'miew/dist/Miew.css';

// @ts-ignore
import { StandaloneStructServiceProvider, STRUCT_SERVICE_INITIALIZED_EVENT } from 'ketcher-standalone/dist/binaryWasm';
import { Editor } from 'ketcher-react';
import { ketcherProvider as coreProvider } from 'ketcher-core';
import { forwardRef, useImperativeHandle, useRef, useEffect, useCallback } from 'react';
import type { Ketcher } from 'ketcher-core';
import { SupportedFormat, FORMAT_CONFIGS } from '../../../types/ketcher';

// Monkey-patch the imported coreProvider
if (typeof window !== 'undefined' && coreProvider) {
    const originalAdd = (coreProvider as any).addKetcherInstance?.bind(coreProvider);
    const originalGet = coreProvider.getKetcher?.bind(coreProvider);
    
    (coreProvider as any).addKetcherInstance = function(instance: any) {
        if (originalAdd) {
            try { originalAdd(instance); } catch (e) {}
        }
        if (instance && !(instance as any).__isGod) {
            (window as any).ketcher = instance;
            (window as any)._ketcherCurrentInstance = instance;
            (window as any)._ketcherInstances = (window as any)._ketcherInstances || new Map();
            if (instance.id) {
                (window as any)._ketcherInstances.set(instance.id, instance);
            }
        }
        if ((window as any).ketcherProvider !== coreProvider) {
            (window as any).ketcherProvider?.addKetcherInstance?.(instance);
        }
    };
    
    (coreProvider as any).getKetcher = function(id?: string): any {
        try {
            const result = originalGet ? originalGet(id) : null;
            if (result && !(result as any).__isGod) return result;
        } catch (e) {}
        
        const globalInstances = (window as any)._ketcherInstances;
        if (id && globalInstances?.has(id)) return globalInstances.get(id);
        
        const current = (window as any)._ketcherCurrentInstance || (window as any).ketcher;
        if (current && !(current as any).__isGod) return current;
        
        return (window as any).ketcher;
    };
    
    if ((coreProvider as any).setKetcherInstance) {
        (coreProvider as any).setKetcherInstance = function(instance: any) {
            (coreProvider as any).addKetcherInstance(instance);
        };
    } else {
        (coreProvider as any).setKetcherInstance = function(instance: any) {
            (coreProvider as any).addKetcherInstance(instance);
        };
    }
}

// Create a proxy for the provider to capture and reuse the internal structService instance.
// This is critical because creating a new StandaloneStructService overwrites the global worker's onmessage handler,
// causing the main Ketcher instance to stop receiving events (hanging).
const structServiceProvider = new StandaloneStructServiceProvider();
let sharedStructService: any = null;
const STRUCT_SERVICE_READY_KEY = '__ketcherStructServiceReady';
const STRUCT_SERVICE_PING_COOLDOWN_MS = 5000;
let structServiceInfoPromise: Promise<boolean> | null = null;
let structServiceInfoLast = 0;

const isStructServiceReady = (): boolean => {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any)[STRUCT_SERVICE_READY_KEY]);
};

const waitForStructServiceReady = (timeoutMs = 15000): Promise<boolean> => {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if (isStructServiceReady()) return Promise.resolve(true);

    return new Promise((resolve) => {
        const handler = () => {
            (window as any)[STRUCT_SERVICE_READY_KEY] = true;
            cleanup();
            resolve(true);
        };

        const timer = setTimeout(() => {
            cleanup();
            resolve(false);
        }, timeoutMs);

        const cleanup = () => {
            clearTimeout(timer);
            window.removeEventListener(STRUCT_SERVICE_INITIALIZED_EVENT, handler);
        };

        window.addEventListener(STRUCT_SERVICE_INITIALIZED_EVENT, handler, { once: true });
    });
};

const pingStructService = async (service: any, timeoutMs = 15000): Promise<boolean> => {
    if (!service || typeof service.info !== 'function') return false;
    if (isStructServiceReady()) return true;

    const now = Date.now();
    if (structServiceInfoPromise && now - structServiceInfoLast < STRUCT_SERVICE_PING_COOLDOWN_MS) {
        return structServiceInfoPromise;
    }

    structServiceInfoLast = now;
    structServiceInfoPromise = (async () => {
        try {
            const infoPromise = service.info();
            const info = await Promise.race([
                infoPromise,
                new Promise((_, reject) => setTimeout(() => reject(new Error('StructService info timed out')), timeoutMs)),
            ]);
            if (info) {
                if (typeof window !== 'undefined') {
                    (window as any)[STRUCT_SERVICE_READY_KEY] = true;
                }
                return true;
            }
        } catch (e) {
            console.error('[KetcherStandaloneWrapper] StructService info failed:', e);
        } finally {
            if (!isStructServiceReady()) {
                structServiceInfoPromise = null;
            }
        }
        return false;
    })();

    return structServiceInfoPromise;
};

if (typeof window !== 'undefined') {
    const w = window as any;
    if (w[STRUCT_SERVICE_READY_KEY] === undefined) {
        w[STRUCT_SERVICE_READY_KEY] = false;
    }
    window.addEventListener(
        STRUCT_SERVICE_INITIALIZED_EVENT,
        () => {
            w[STRUCT_SERVICE_READY_KEY] = true;
        },
        { once: true }
    );
}

const structServiceProviderProxy = new Proxy(structServiceProvider, {
    get(target, prop, receiver) {
        if (prop === 'createStructService') {
            return function(...args: any[]) {
                const service = (target as any).createStructService(...args);
                sharedStructService = service;
                console.log('Hyper-Omega Standalone: Captured shared structService instance');
                return service;
            };
        }
        return Reflect.get(target, prop, receiver);
    }
});

export interface KetcherStandaloneWrapperProps {
  onInit?: (ketcher: Ketcher) => void;
  initialStruct?: string;
  className?: string;
}

export interface KetcherStandaloneRef {
  getKetcher: () => Ketcher | undefined;
  getStructure: (format: SupportedFormat) => Promise<string>;
  setStructure: (content: string) => Promise<void>;
  isMacromoleculeMode: () => boolean;
  clear: () => Promise<void>;
}

export const KetcherStandaloneWrapper = forwardRef<KetcherStandaloneRef, KetcherStandaloneWrapperProps>((props, ref) => {
  const ketcherInstance = useRef<Ketcher | null>(null);
  const isMacroMode = useRef<boolean>(false);

  // Get structure in the specified format with timeout
  const getStructure = useCallback(async (format: SupportedFormat): Promise<string> => {
    const ketcher = ketcherInstance.current;
    if (!ketcher) throw new Error('Ketcher not initialized');

    const timeout = (ms: number) => new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error('Format conversion timeout')), ms)
    );

    try {
      let contentPromise: Promise<string>;
      
      switch (format) {
        case SupportedFormat.Ket:
          contentPromise = ketcher.getKet();
          break;
        case SupportedFormat.CDXML:
          contentPromise = (ketcher as any).getCDXml?.() || ketcher.getKet();
          break;
        case SupportedFormat.Mol:
          contentPromise = (ketcher as any).getMolfile?.() || ketcher.getKet();
          break;
        case SupportedFormat.Smiles:
          contentPromise = (ketcher as any).getSmiles?.() || ketcher.getKet();
          break;
        case SupportedFormat.FASTA:
          contentPromise = (ketcher as any).getFasta?.() || ketcher.getKet();
          break;
        case SupportedFormat.HELM:
          contentPromise = (ketcher as any).getHelm?.() || ketcher.getKet();
          break;
        case SupportedFormat.SEQUENCE:
          contentPromise = (ketcher as any).getSequence?.() || ketcher.getKet();
          break;
        default:
          contentPromise = ketcher.getKet();
      }

      // Race against timeout
      return await Promise.race([contentPromise, timeout(5000)]);
    } catch (e) {
      console.warn(`Failed to get ${format} format, falling back to KET:`, e);
      // Fallback to KET which always works
      return ketcher.getKet();
    }
  }, []);

  // Helper to validate Molfile contains valid coordinates (no NaN)
  const validateMolfile = (molfile: string): { valid: boolean; reason?: string } => {
    try {
      const lines = molfile.split('\n');
      // Find the counts line (typically line 4 in V2000 format)
      for (let i = 0; i < Math.min(10, lines.length); i++) {
        if (lines[i].includes('V2000') || lines[i].includes('V3000')) {
          // Found the version marker, atoms start after this
          const atomStartLine = i + 1;
          // Parse first few atoms to check for NaN
          for (let j = atomStartLine; j < Math.min(atomStartLine + 10, lines.length); j++) {
            const line = lines[j].trim();
            if (!line || line.startsWith('M  END')) break;
            
            // Extract coordinates (first 3 fields in V2000 format)
            const parts = line.trim().split(/\s+/);
            if (parts.length >= 3) {
              const x = parseFloat(parts[0]);
              const y = parseFloat(parts[1]);
              const z = parseFloat(parts[2]);
              
              if (isNaN(x) || isNaN(y) || isNaN(z)) {
                return { 
                  valid: false, 
                  reason: `NaN coordinate found in atom line ${j}: "${line}" (x=${x}, y=${y}, z=${z})`
                };
              }
              
              // Also check for undefined/null values that parseFloat converts to NaN
              if (!isFinite(x) || !isFinite(y) || !isFinite(z)) {
                return {
                  valid: false,
                  reason: `Invalid coordinate in atom line ${j}: "${line}" (x=${x}, y=${y}, z=${z})`
                };
              }
            }
          }
          break;
        }
      }
      return { valid: true };
    } catch (e) {
      return { valid: false, reason: `Validation error: ${e}` };
    }
  };

  // Helper to click Zoom 100% button (workaround for CDXML positioning issue)
  const clickZoom100 = () => {
    try {
      // Try with data-testid first (most reliable)
      const zoomButton = document.querySelector('[data-testid="zoom-default"]') as HTMLButtonElement;
      if (zoomButton) {
        console.log('[KetcherStandaloneWrapper] Clicking Zoom 100% button...');
        zoomButton.click();
        return true;
      }
      
      // Fallback: try by title attribute
      const zoomByTitle = document.querySelector('button[title="Zoom 100%"]') as HTMLButtonElement;
      if (zoomByTitle) {
        console.log('[KetcherStandaloneWrapper] Clicking Zoom 100% button (via title)...');
        zoomByTitle.click();
        return true;
      }
      
      console.warn('[KetcherStandaloneWrapper] Zoom 100% button not found');
      return false;
    } catch (e) {
      console.error('[KetcherStandaloneWrapper] Error clicking Zoom 100% button:', e);
      return false;
    }
  };

  // Set structure content (auto-detects format)
  const setStructure = useCallback(async (content: string): Promise<void> => {
    const k = ketcherInstance.current;
    if (!k) throw new Error('Ketcher not initialized');
    
    console.log('[KetcherStandaloneWrapper] setStructure called', {
      contentLength: content?.length,
      contentType: content?.substring(0, 50),
    });
    
    try {
      // Determine correct API surface
      const api = 
        typeof k.setMolecule === 'function' ? k :
        (k as any).api && typeof (k as any).api.setMolecule === 'function' ? (k as any).api :
        null;

      if (!api) throw new Error('ketcher API not ready');

      // Explicitly handle XML content (CDXML) by running Layout to fix coordinates
      if (content.trim().startsWith('<')) {
         console.log('[KetcherStandaloneWrapper] XML content detected. Running layout pipeline to prevent NaN errors...');
         try {
           const structService = (k as any).structService || sharedStructService;
           if (!structService || typeof structService.layout !== 'function') {
               console.warn('[KetcherStandaloneWrapper] No structService available for layout; falling back to direct setMolecule...');
               throw new Error('StructService not available');
           }
           if (!sharedStructService) sharedStructService = structService;
           
           // Helper for timeout (using any to avoid TSX generic parsing issues)
           const withTimeout = (promise: Promise<any>, ms: number, label: string): Promise<any> => {
               return Promise.race([
                   promise,
                   new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms))
               ]);
           };

           // Wait for StructService - be MUCH more patient
           console.log('[KetcherStandaloneWrapper] Checking StructService readiness...');
           let ready = isStructServiceReady();
           
           if (!ready) {
             console.log('[KetcherStandaloneWrapper] StructService not ready yet, waiting for initialization event...');
             // Try waiting for the event first (more reliable than ping)
             ready = await waitForStructServiceReady(10000); // Wait up to 10s for event
           }
           
           if (!ready) {
             console.warn('[KetcherStandaloneWrapper] Initialization event didn\'t fire, trying ping...');
             // If event didn't fire, try pinging (but this often fails during startup)
             ready = await pingStructService(structService, 5000);
           }
           
           if (!ready) {
               console.error('[KetcherStandaloneWrapper] StructService not ready after waiting. This CDXML file cannot be processed without layout.');
               console.error('[KetcherStandaloneWrapper] SKIPPING layout - direct setMolecule will likely produce NaN errors.');
               throw new Error('StructService not ready - cannot layout CDXML');
           }

           console.log('[KetcherStandaloneWrapper] StructService confirmed ready, initiating layout...');
           const layoutResult = await withTimeout(
               structService.layout({
                   struct: content,
                   output_format: 'chemical/x-mdl-molfile'
               }),
               20000, // Increase timeout to 20s for layout
               'Layout'
           );

           console.log('[KetcherStandaloneWrapper] Layout call completed', {
             hasResult: !!layoutResult,
             hasStruct: !!layoutResult?.struct,
             structLength: layoutResult?.struct?.length,
             structPreview: layoutResult?.struct?.substring(0, 200),
           });

           if (layoutResult && layoutResult.struct) {
               // CRITICAL: Validate the Molfile before setting it
               const validation = validateMolfile(layoutResult.struct);
               if (!validation.valid) {
                 console.error('[KetcherStandaloneWrapper] Layout produced invalid Molfile:', validation.reason);
                 console.error('[KetcherStandaloneWrapper] Invalid Molfile content:', layoutResult.struct);
                 throw new Error(`Layout validation failed: ${validation.reason}`);
               }

               console.log('[KetcherStandaloneWrapper] Layout validation passed. Setting molecule...');
               const result = await api.setMolecule(layoutResult.struct);
               console.log('[KetcherStandaloneWrapper] setMolecule completed successfully', result);
               
               // Workaround: Click Zoom 100% button to properly size the structure
               // (CDXML structures often appear in upper right corner without this)
               setTimeout(() => {
                 clickZoom100();
               }, 100); // Small delay to ensure DOM is ready
               return;
           } else {
             console.error('[KetcherStandaloneWrapper] Layout returned no struct data');
             throw new Error('Layout returned empty result');
           }
         } catch (pipelineError) {
           console.error('[KetcherStandaloneWrapper] Layout pipeline failed:', pipelineError);
           // For CDXML, DON'T fall back to direct setMolecule as it will cause NaN
           console.error('[KetcherStandaloneWrapper] CDXML requires layout. Cannot load without working StructService.');
           throw new Error(`Failed to load CDXML: ${pipelineError}`);
         }
      }

      // Explicitly handle HELM content
      // HELM usually ends with $V2.0 and contains parts separated by $
      // e.g. DNA1{...}$$$$V2.0
      if (content.includes('$') && (content.includes('V2.0') || content.startsWith('DNA') || content.startsWith('RNA') || content.startsWith('PEPTIDE'))) {
          console.log('[KetcherStandaloneWrapper] HELM content detected. Trying specific HELM handling...');
          
          // Try setHelm if available (it might be on ketcher instance directly or api)
          const setHelmFn = (api as any).setHelm || (k as any).setHelm;
          
          if (typeof setHelmFn === 'function') {
              console.log('[KetcherStandaloneWrapper] Calling setHelm...');
              try {
                  await setHelmFn.call(api, content); // Try calling on api context first
                  console.log('[KetcherStandaloneWrapper] setHelm completed');
                  // Workaround: Click Zoom 100% button to properly size/center the structure after HELM load
                  setTimeout(() => {
                      clickZoom100();
                  }, 100);
                  return;
              } catch (e) {
                  console.warn('[KetcherStandaloneWrapper] setHelm failed, trying setMolecule fallback:', e);
              }
          } else {
              console.warn('[KetcherStandaloneWrapper] setHelm function not found, falling back to setMolecule');
          }
      }

      console.log('[KetcherStandaloneWrapper] Calling api.setMolecule (direct)...');
      const result = await api.setMolecule(content);
      console.log('[KetcherStandaloneWrapper] setMolecule result:', result);
    } catch (err) {
      console.error('[KetcherStandaloneWrapper] setMolecule error:', err);
      throw err;
    }
  }, []);

  // Check if currently in macromolecule mode
  const isMacromoleculeMode = useCallback((): boolean => {
    return isMacroMode.current || (typeof window !== 'undefined' && (window as any).isPolymerEditorTurnedOn);
  }, []);

  // Clear the editor (create blank canvas)
  const clear = useCallback(async (): Promise<void> => {
    const k = ketcherInstance.current;
    if (!k) throw new Error('Ketcher not initialized');
    
    // Get current mode to preserve it
    const isMacro = isMacromoleculeMode();
    
    try {
      // Use setMolecule with empty KET structure
      const emptyKet = isMacro 
        ? '{"root":{"nodes":[]}}' 
        : '';
      
      const api = 
        typeof k.setMolecule === 'function' ? k :
        (k as any).api && typeof (k as any).api.setMolecule === 'function' ? (k as any).api :
        null;

      if (!api) throw new Error('ketcher API not ready');
      
      await api.setMolecule(emptyKet);
      console.log('[KetcherStandaloneWrapper] Canvas cleared');
    } catch (err) {
      console.error('[KetcherStandaloneWrapper] clear error:', err);
      throw err;
    }
  }, [isMacromoleculeMode]);

  useImperativeHandle(ref, () => ({
    getKetcher: () => ketcherInstance.current ?? undefined,
    getStructure,
    setStructure,
    isMacromoleculeMode,
    clear,
  }));

  // Sync to global on every render
  useEffect(() => {
    if (ketcherInstance.current) {
      (window as any).ketcher = ketcherInstance.current;
      (window as any)._ketcherCurrentInstance = ketcherInstance.current;
    }
  });

  // Track macro mode changes
  useEffect(() => {
    const checkMacroMode = () => {
      isMacroMode.current = (window as any).isPolymerEditorTurnedOn === true;
    };
    
    // Check periodically for mode changes
    const interval = setInterval(checkMacroMode, 500);
    return () => clearInterval(interval);
  }, []);

  const handleInit = (ketcher: any) => {
    if (!ketcher) return;
    
    console.log("Ketcher Standalone Initialized", !!ketcher);
    ketcherInstance.current = ketcher;
    if (!sharedStructService && (ketcher as any).structService) {
      sharedStructService = (ketcher as any).structService;
      console.log('Hyper-Omega Standalone: Captured structService from ketcher instance');
    }
    // Kick the worker once on init so readiness is visible in logs
    if ((ketcher as any).structService) {
      pingStructService((ketcher as any).structService, 15000);
    }
    
    if (typeof window !== 'undefined' && (window as any).ketcherProvider) {
      (window as any).ketcherProvider.addKetcherInstance(ketcher);
    }

    if (props.initialStruct) {
      ketcher.setMolecule(props.initialStruct);
    }

    if (props.onInit) {
      props.onInit(ketcher as Ketcher);
    }
  };

  return (
    <div 
      className={props.className} 
      style={{ 
        height: '600px', 
        width: '100%', 
        position: 'relative',
        backgroundColor: '#ffffff',
        border: '1px solid #ccc',
        overflow: 'hidden'
      }}
    >
      <style jsx global>{`
        .Ketcher-root {
          position: absolute !important;
          inset: 0 !important;
          height: 100% !important;
          width: 100% !important;
          display: flex !important;
          flex-direction: column !important;
          background-color: #ffffff !important;
          color: #333333 !important;
        }

        .Ketcher-root .Ketcher-canvas-container,
        .Ketcher-root [class*="Toolbar-root"],
        .Ketcher-root [class*="App-root"],
        .Ketcher-root [class*="App-content"] {
          background-color: #ffffff !important;
        }

        .Ketcher-root canvas {
          display: block !important;
          background-color: #ffffff !important;
        }

        .Ketcher-root * {
          border-color: #CAD3DD !important;
        }
      `}</style>
      <Editor
        staticResourcesUrl={process.env.NEXT_PUBLIC_STATIC_URL || ""} 
        structServiceProvider={structServiceProviderProxy}
        errorHandler={(message: string) => console.error("Ketcher Standalone Warning:", message)}
        onInit={handleInit}
      />
    </div>
  );
});

KetcherStandaloneWrapper.displayName = 'KetcherStandaloneWrapper';
