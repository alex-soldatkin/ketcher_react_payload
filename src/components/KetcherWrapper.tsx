'use client';

import 'ketcher-react/dist/index.css';
import 'miew/dist/Miew.css';

// --- Hyper-Omega Resilience Layer (MUST run before any ketcher imports) ---
// This layer intercepts and unifies all Ketcher state across Turbopack-isolated bundles.

if (typeof window !== 'undefined') {
    // 1. Create a robust eventBus mock that won't throw
    const createEventBusMock = () => {
        const listeners: Map<string, Set<Function>> = new Map();
        return {
            addListener: (event: string, callback: Function) => {
                if (!listeners.has(event)) listeners.set(event, new Set());
                listeners.get(event)!.add(callback);
            },
            removeListener: (event: string, callback: Function) => {
                listeners.get(event)?.delete(callback);
            },
            dispatch: (event: string, ...args: any[]) => {
                listeners.get(event)?.forEach(cb => {
                    try { cb(...args); } catch (e) {}
                });
            },
            // Alias methods used by different Ketcher versions
            on: function(e: string, cb: Function) { this.addListener(e, cb); },
            off: function(e: string, cb: Function) { this.removeListener(e, cb); },
            emit: function(e: string, ...args: any[]) { this.dispatch(e, ...args); },
        };
    };

    // 2. Create a Recursive God Proxy that handles ANY property access gracefully
    const createGodProxy = (id = 'god-proxy', overrides: Record<string, any> = {}): any => {
        const noop = () => {};
        const eventBusMock = createEventBusMock();
        
        const handler: ProxyHandler<any> = {
            get: (target, prop) => {
                // Return actual overrides if provided
                if (typeof prop === 'string' && prop in overrides) return overrides[prop];
                
                // Handle all Symbol properties to prevent React serialization issues
                if (typeof prop === 'symbol') {
                    // These symbols must return undefined to prevent serialization errors
                    if (prop === Symbol.toPrimitive || 
                        prop === Symbol.toStringTag ||
                        prop === Symbol.iterator ||
                        prop === Symbol.asyncIterator) {
                        return undefined;
                    }
                    // For other symbols, return undefined
                    return undefined;
                }
                
                // Prevent promise confusion
                if (prop === 'then') return undefined;
                if (prop === 'toJSON') return () => ({ id, __isGod: true });
                if (prop === '__isGod') return true;
                if (prop === 'id') return id;
                
                // Return the real eventBus mock for event handling
                if (prop === 'eventBus') return eventBusMock;
                
                // Events object (used by macromolecules editor)
                if (prop === 'events') {
                    return new Proxy({}, {
                        get: (_, eventName) => ({
                            add: noop,
                            remove: noop,
                            dispatch: noop,
                        }),
                    });
                }
                
                // editor.render needs special handling
                if (prop === 'render') {
                    return { update: noop, clientArea: { x: 0, y: 0, width: 800, height: 600 } };
                }
                
                // Common methods that should return themselves or noop
                if (['add', 'remove', 'addListener', 'removeListener', 'on', 'off', 'emit', 
                     'subscribe', 'unsubscribe', 'dispatch', 'focus', 'blur', 'update',
                     'setMolecule', 'getMolecule', 'getKet', 'setKet', 'getMolfile',
                     'switchToMacromolecules', 'switchToMicromolecules', 'close',
                     'closeMonomerCreationWizard', 'focusCliparea'].includes(prop as string)) {
                    return noop;
                }
                
                // Properties that might be rendered as React children should return empty values
                if (prop === 'children' || prop === 'className' || prop === 'style') {
                    return null;
                }
                
                // String coercion methods should return proper strings
                if (prop === 'toString' || prop === 'valueOf') {
                    return () => `[GodProxy:${id}]`;
                }
                
                // Length and similar numeric properties
                if (prop === 'length' || prop === 'size') {
                    return 0;
                }
                
                // Return a new proxy for any other property access (recursive)
                return createGodProxy(`${id}.${String(prop)}`);
            },
            apply: (target, thisArg, args) => {
                // When called as a function, return the proxy for chaining
                return createGodProxy(`${id}()`);
            },
            construct: (target, args) => {
                return createGodProxy(`new ${id}`);
            },
            has: () => true,
            set: () => true,
        };
        
        return new Proxy(noop, handler);
    };

    // 3. Initialize global ketcher instance with god proxy
    if (!(window as any).ketcher || (window as any).ketcher?.__isGod) {
        (window as any).ketcher = createGodProxy('global-ketcher');
    }
    (window as any)._ketcherCurrentInstance = (window as any).ketcher;

    // 4. Create a unified ketcherProvider that works across all bundles
    const createUnifiedProvider = () => {
        const instances: Map<string, any> = new Map();
        let currentId = '';
        
        return {
            __isHyperOmega: true,
            addKetcherInstance: (ketcher: any, id?: string) => {
                const ketcherId = id || ketcher?.id || `ketcher-${Date.now()}`;
                console.log('Hyper-Omega: Registering ketcher instance', ketcherId);
                if (ketcher && !ketcher.__isGod) {
                    instances.set(ketcherId, ketcher);
                    currentId = ketcherId;
                    (window as any).ketcher = ketcher;
                    (window as any)._ketcherCurrentInstance = ketcher;
                    // Store on ketcher itself for cross-bundle access
                    ketcher.__registeredWithHyperOmega = true;
                }
            },
            // Alias for compatibility with different ketcher versions
            setKetcherInstance: function(ketcher: any, id?: string) {
                this.addKetcherInstance(ketcher, id);
            },
            getKetcher: (id?: string): any => {
                // Try to get from instances map
                if (id && instances.has(id)) {
                    return instances.get(id);
                }
                // Fall back to current or global
                if (currentId && instances.has(currentId)) {
                    return instances.get(currentId);
                }
                // Last resort: return global or god proxy
                const global = (window as any)._ketcherCurrentInstance || (window as any).ketcher;
                return global || createGodProxy('fallback-ketcher');
            },
            removeKetcherInstance: (id: string) => {
                instances.delete(id);
            },
        };
    };

    // 5. Install the unified provider, intercepting any attempts to overwrite
    const unifiedProvider = createUnifiedProvider();
    
    try {
        Object.defineProperty(window, 'ketcherProvider', {
            get: () => unifiedProvider,
            set: (v) => {
                console.log('Hyper-Omega: ketcherProvider overwrite intercepted from:', v?.__isHyperOmega ? 'self' : 'external');
                // Merge any existing instances from the new provider
                if (v && typeof v.getKetcher === 'function' && !v.__isHyperOmega) {
                    try {
                        const existing = v.getKetcher();
                        if (existing && !existing.__isGod) {
                            unifiedProvider.addKetcherInstance(existing);
                        }
                    } catch (e) {}
                }
            },
            configurable: false, // Make it truly immutable
            enumerable: true,
        });
    } catch (e) {
        console.warn('Hyper-Omega: Could not define ketcherProvider property', e);
        (window as any).ketcherProvider = unifiedProvider;
    }

    // 6. Squelch console noise from HMR and React strict mode
    if (typeof document !== 'undefined') {
        const originalError = console.error;
        const originalWarn = console.warn;
        const squelchPatterns = ['createRoot()', 'event":"ping"', 'HMR', 'TURBOPACK', 'Warning: Cannot update'];
        
        console.error = (...args) => {
            const msg = args.join(' ');
            if (squelchPatterns.some(p => msg.includes(p))) return;
            originalError.apply(console, args);
        };
        
        console.warn = (...args) => {
            const msg = args.join(' ');
            if (squelchPatterns.some(p => msg.includes(p))) return;
            originalWarn.apply(console, args);
        };

        // Intercept unhandled rejections from HMR
        window.addEventListener('unhandledrejection', (event: any) => {
            const msg = event.reason?.message || String(event.reason) || '';
            if (msg.includes('ping') || msg.includes('HMR') || msg.includes('TURBOPACK')) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, true);
    }
}

// Now import ketcher packages AFTER the resilience layer is set up
// @ts-ignore
import { StandaloneStructServiceProvider } from 'ketcher-standalone/dist/binaryWasm';
import { Editor } from 'ketcher-react';
import { ketcherProvider as coreProvider } from 'ketcher-core';
import { forwardRef, useImperativeHandle, useRef, useEffect } from 'react';
import type { Ketcher } from 'ketcher-core';

// CRITICAL: Monkey-patch the imported coreProvider to use our global unified store
// This ensures that even internal imports within bundled ketcher-macromolecules 
// will find the ketcher instance through the same coreProvider object.
if (typeof window !== 'undefined' && coreProvider) {
    // Store original methods
    const originalAdd = coreProvider.addKetcherInstance?.bind(coreProvider);
    const originalGet = coreProvider.getKetcher?.bind(coreProvider);
    
    // Patch addKetcherInstance to register with both coreProvider AND our global
    (coreProvider as any).addKetcherInstance = function(instance: any) {
        console.log('Hyper-Omega: Intercepted addKetcherInstance on coreProvider', instance?.id);
        // Call original first
        if (originalAdd) {
            try { originalAdd(instance); } catch (e) { console.log('Original add failed:', e); }
        }
        // Also register with our global
        if (instance && !(instance as any).__isGod) {
            (window as any).ketcher = instance;
            (window as any)._ketcherCurrentInstance = instance;
            (window as any)._ketcherInstances = (window as any)._ketcherInstances || new Map();
            if (instance.id) {
                (window as any)._ketcherInstances.set(instance.id, instance);
            }
        }
        // Also register with global ketcherProvider if different
        if ((window as any).ketcherProvider !== coreProvider) {
            (window as any).ketcherProvider?.addKetcherInstance?.(instance);
        }
    };
    
    // Patch getKetcher to fall back to our global if not found
    (coreProvider as any).getKetcher = function(id?: string): any {
        // Try original first
        try {
            const result = originalGet ? originalGet(id) : null;
            if (result && !(result as any).__isGod) {
                return result;
            }
        } catch (e) {
            // Original threw, will fall back
        }
        
        // Fall back to global instances
        const globalInstances = (window as any)._ketcherInstances;
        if (id && globalInstances?.has(id)) {
            return globalInstances.get(id);
        }
        
        // Try global current instance
        const current = (window as any)._ketcherCurrentInstance || (window as any).ketcher;
        if (current && !(current as any).__isGod) {
            return current;
        }
        
        // Last resort: return a god proxy to prevent crashes
        console.warn('Hyper-Omega: getKetcher returning fallback proxy for id:', id);
        return (window as any).ketcher;
    };
    
    // Patch setKetcherInstance if it exists
    if ((coreProvider as any).setKetcherInstance) {
        const originalSet = (coreProvider as any).setKetcherInstance.bind(coreProvider);
        (coreProvider as any).setKetcherInstance = function(instance: any) {
            (coreProvider as any).addKetcherInstance(instance);
        };
    } else {
        (coreProvider as any).setKetcherInstance = function(instance: any) {
            (coreProvider as any).addKetcherInstance(instance);
        };
    }
    
    console.log('Hyper-Omega: Successfully patched coreProvider methods');
}



const structServiceProvider = new StandaloneStructServiceProvider();

interface KetcherWrapperProps {
  onInit?: (ketcher: Ketcher) => void;
  initialStruct?: string;
  className?: string;
}

export interface KetcherRef {
  getKetcher: () => Ketcher | undefined;
}

export const KetcherWrapper = forwardRef<KetcherRef, KetcherWrapperProps>((props, ref) => {
  const ketcherInstance = useRef<Ketcher | null>(null);

  useImperativeHandle(ref, () => ({
    getKetcher: () => ketcherInstance.current ?? undefined
  }));

  // sync to global on every render to catch race conditions and mode switches
  useEffect(() => {
    if (ketcherInstance.current) {
        (window as any).ketcher = ketcherInstance.current;
        (window as any)._ketcherCurrentInstance = ketcherInstance.current;
    }
  });

  const handleInit = (ketcher: any) => {
    if (!ketcher) return;
    
    console.log("Ketcher Hyper-Omega Initialized", !!ketcher);
    ketcherInstance.current = ketcher;
    
    // Register with unified provider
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
        /* Reset and Force Layout to Fill the Field Box */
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
        structServiceProvider={structServiceProvider}
        errorHandler={(message: string) => console.error("Ketcher Resilience Warning:", message)}
        onInit={handleInit}
      />
    </div>
  );
});

KetcherWrapper.displayName = 'KetcherWrapper';
