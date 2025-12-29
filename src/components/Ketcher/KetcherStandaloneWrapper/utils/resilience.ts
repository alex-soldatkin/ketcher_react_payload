'use client';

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
                if (typeof prop === 'string' && prop in overrides) return overrides[prop];
                
                if (typeof prop === 'symbol') {
                    if (prop === Symbol.toPrimitive || 
                        prop === Symbol.toStringTag ||
                        prop === Symbol.iterator ||
                        prop === Symbol.asyncIterator) {
                        return undefined;
                    }
                    return undefined;
                }
                
                if (prop === 'then') return undefined;
                if (prop === 'toJSON') return () => ({ id, __isGod: true });
                if (prop === '__isGod') return true;
                if (prop === 'id') return id;
                if (prop === 'eventBus') return eventBusMock;
                
                if (prop === 'events') {
                    return new Proxy({}, {
                        get: (_, eventName) => ({
                            add: noop,
                            remove: noop,
                            dispatch: noop,
                        }),
                    });
                }
                
                if (prop === 'render') {
                    return { update: noop, clientArea: { x: 0, y: 0, width: 800, height: 600 } };
                }
                
                if (['add', 'remove', 'addListener', 'removeListener', 'on', 'off', 'emit', 
                     'subscribe', 'unsubscribe', 'dispatch', 'focus', 'blur', 'update',
                     'setMolecule', 'getMolecule', 'getKet', 'setKet', 'getMolfile',
                     'getCDXml', 'getSmiles', 'getFasta', 'getHelm', 'getSequence',
                     'switchToMacromolecules', 'switchToMicromolecules', 'close',
                     'closeMonomerCreationWizard', 'focusCliparea'].includes(prop as string)) {
                    return noop;
                }
                
                if (prop === 'children' || prop === 'className' || prop === 'style') {
                    return null;
                }
                
                if (prop === 'toString' || prop === 'valueOf') {
                    return () => `[GodProxy:${id}]`;
                }
                
                if (prop === 'length' || prop === 'size') {
                    return 0;
                }
                
                return createGodProxy(`${id}.${String(prop)}`);
            },
            apply: (target, thisArg, args) => createGodProxy(`${id}()`),
            construct: (target, args) => createGodProxy(`new ${id}`),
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

    // 4. Create a unified ketcherProvider
    const createUnifiedProvider = () => {
        const instances: Map<string, any> = new Map();
        let currentId = '';
        
        return {
            __isHyperOmega: true,
            addKetcherInstance: (ketcher: any, id?: string) => {
                const ketcherId = id || ketcher?.id || `ketcher-${Date.now()}`;
                console.log('Hyper-Omega Standalone: Registering ketcher instance', ketcherId);
                if (ketcher && !ketcher.__isGod) {
                    instances.set(ketcherId, ketcher);
                    currentId = ketcherId;
                    (window as any).ketcher = ketcher;
                    (window as any)._ketcherCurrentInstance = ketcher;
                    ketcher.__registeredWithHyperOmega = true;
                }
            },
            setKetcherInstance: function(ketcher: any, id?: string) {
                this.addKetcherInstance(ketcher, id);
            },
            getKetcher: (id?: string): any => {
                if (id && instances.has(id)) return instances.get(id);
                if (currentId && instances.has(currentId)) return instances.get(currentId);
                const global = (window as any)._ketcherCurrentInstance || (window as any).ketcher;
                return global || createGodProxy('fallback-ketcher');
            },
            removeKetcherInstance: (id: string) => {
                instances.delete(id);
            },
        };
    };

    // 5. Install the unified provider
    const unifiedProvider = createUnifiedProvider();
    
    try {
        Object.defineProperty(window, 'ketcherProvider', {
            get: () => unifiedProvider,
            set: (v) => {
                if (v && typeof v.getKetcher === 'function' && !v.__isHyperOmega) {
                    try {
                        const existing = v.getKetcher();
                        if (existing && !existing.__isGod) {
                            unifiedProvider.addKetcherInstance(existing);
                        }
                    } catch (e) {}
                }
            },
            configurable: false,
            enumerable: true,
        });
    } catch (e) {
        (window as any).ketcherProvider = unifiedProvider;
    }

    // 6. Squelch console noise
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

        window.addEventListener('unhandledrejection', (event: any) => {
            const msg = event.reason?.message || String(event.reason) || '';
            if (msg.includes('ping') || msg.includes('HMR') || msg.includes('TURBOPACK')) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, true);
    }
}
