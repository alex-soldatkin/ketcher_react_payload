'use client';

import { useField, toast } from '@payloadcms/ui';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { KetcherStandaloneLoader } from '../KetcherStandaloneLoader';
import { StructureFileSelectorV2 } from '../StructureFileSelectorV2';
import type { KetcherStandaloneRef } from '../KetcherStandaloneWrapper';
import type { Ketcher } from 'ketcher-core';
import { StructureFile, SupportedFormat } from '../../../types/ketcher';

type Props = {
    path: string;
    label?: string; 
};

/**
 * KetcherStandaloneField - Payload CMS field component using the standalone wrapper
 * with enhanced CDXML import/export support.
 */
export const KetcherStandaloneField: React.FC<Props> = ({ path, label }) => {
    // Access sibling fields
    const sequenceField = useField<string>({ path: 'sequence' });
    const activeStructureField = useField<string | { id: string } | null>({ path: 'activeStructure' });
    const structureFilesField = useField<(string | StructureFile)[]>({ path: 'structureFiles' });
    const lastSyncedSequenceField = useField<string>({ path: 'lastSyncedSequence' });

    const sequenceValue = sequenceField.value;
    const setSequenceValue = sequenceField.setValue;
    const setLastSyncedSequence = lastSyncedSequenceField.setValue;

    const ketcherRef = useRef<KetcherStandaloneRef | null>(null);
    const [structureFiles, setStructureFiles] = useState<StructureFile[]>([]);
    const [activeStructureId, setActiveStructureId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isReady, setIsReady] = useState(false);

    // Extract ID from relationship field value
    const getIdFromFieldValue = (value: string | { id: string } | null | undefined): string | null => {
        if (!value) return null;
        if (typeof value === 'string') return value;
        if (typeof value === 'object' && 'id' in value) return value.id;
        return null;
    };

    // Sync activeStructureId from field
    useEffect(() => {
        const id = getIdFromFieldValue(activeStructureField.value);
        setActiveStructureId(id);
    }, [activeStructureField.value]);

    // Fetch and populate structure files
    useEffect(() => {
        const fetchStructureFiles = async () => {
            const files = structureFilesField.value;
            if (!files || files.length === 0) {
                setStructureFiles([]);
                return;
            }

            const populatedFiles: StructureFile[] = [];
            for (const file of files) {
                if (typeof file === 'object' && 'id' in file) {
                    populatedFiles.push(file as StructureFile);
                } else if (typeof file === 'string') {
                    try {
                        const res = await fetch(`/api/structure-files/${file}?depth=0`);
                        if (res.ok) {
                            const data = await res.json();
                            populatedFiles.push(data);
                        }
                    } catch (e) {
                        console.error('Failed to fetch structure file:', e);
                    }
                }
            }
            setStructureFiles(populatedFiles);
        };

        fetchStructureFiles();
    }, [structureFilesField.value]);

    // Load active structure into Ketcher on init
    useEffect(() => {
        const loadActiveStructure = async () => {
            console.log('[KetcherStandaloneField] loadActiveStructure called', {
                isReady,
                activeStructureId,
                isLoading,
                hasKetcherRef: !!ketcherRef.current,
            });
            
            if (!isReady || !activeStructureId || isLoading) {
                console.log('[KetcherStandaloneField] Skipping load - conditions not met');
                return;
            }

            setIsLoading(true);
            try {
                console.log('[KetcherStandaloneField] Fetching structure document:', activeStructureId);
                
                const docRes = await fetch(`/api/structure-files/${activeStructureId}`);
                console.log('[KetcherStandaloneField] Document fetch response:', docRes.status, docRes.ok);
                
                if (!docRes.ok) throw new Error('Failed to fetch structure file document');
                
                const doc = await docRes.json();
                console.log('[KetcherStandaloneField] Document data:', {
                    id: doc.id,
                    filename: doc.filename,
                    format: doc.format,
                    url: doc.url,
                });
                
                const fileUrl = doc.url;
                if (!fileUrl) throw new Error('No file URL in document');
                
                console.log('[KetcherStandaloneField] Fetching file content from:', fileUrl);
                const fileRes = await fetch(fileUrl);
                console.log('[KetcherStandaloneField] File fetch response:', fileRes.status, fileRes.ok);
                
                if (!fileRes.ok) throw new Error('Failed to fetch file content');
                
                const content = await fileRes.text();
                console.log('[KetcherStandaloneField] File content loaded:', {
                    length: content?.length,
                    preview: content?.substring(0, 200),
                });
                
                if (content && ketcherRef.current) {
                    console.log('[KetcherStandaloneField] Calling setStructure...');
                    await ketcherRef.current.setStructure(content);
                    console.log('[KetcherStandaloneField] setStructure completed successfully');
                    toast.success('Structure loaded');
                } else {
                    console.log('[KetcherStandaloneField] Cannot load - no content or no ketcherRef', {
                        hasContent: !!content,
                        hasKetcherRef: !!ketcherRef.current,
                    });
                }
            } catch (e) {
                console.error('[KetcherStandaloneField] Failed to load structure:', e);
                toast.error('Failed to load structure file');
            } finally {
                setIsLoading(false);
            }
        };

        loadActiveStructure();
    }, [isReady, activeStructureId]);

    const handleKetcherInit = useCallback((ketcherInstance: Ketcher) => {
        console.log('Ketcher Standalone Field: Ketcher initialized');
        setIsReady(true);
    }, []);

    const handleLoadFile = useCallback(async (fileId: string) => {
        if (!ketcherRef.current) {
            toast.error('Ketcher editor not initialized');
            return;
        }

        setIsLoading(true);
        try {
            const docRes = await fetch(`/api/structure-files/${fileId}`);
            if (!docRes.ok) throw new Error('Failed to fetch structure file document');
            
            const doc = await docRes.json();
            const fileUrl = doc.url;
            if (!fileUrl) throw new Error('No file URL in document');
            
            const fileRes = await fetch(fileUrl);
            if (!fileRes.ok) throw new Error('Failed to fetch file content');
            
            const content = await fileRes.text();
            if (content) {
                await ketcherRef.current.setStructure(content);
                toast.success('Structure loaded');
            }
        } catch (e) {
            console.error('Failed to load structure:', e);
            toast.error('Failed to load structure file');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const handleSaveNew = useCallback(async (
        content: string, 
        extractedSequence: string, 
        format: string = 'ket',
        filename?: string
    ): Promise<StructureFile | null> => {
        try {
            const maxVersion = structureFiles.reduce((max, f) => Math.max(max, f.version || 0), 0);
            const newVersion = maxVersion + 1;

            const formatMimes: Record<string, { mimeType: string; ext: string }> = {
                ket: { mimeType: 'application/json', ext: 'ket' },
                mol: { mimeType: 'chemical/x-mdl-molfile', ext: 'mol' },
            };
            const mimeType = formatMimes[format]?.mimeType || 'application/octet-stream';
            const blob = new Blob([content], { type: mimeType });
            const formData = new FormData();
            
            // Use provided filename or generate default
            const fileName = filename || `structure_v2-${Date.now()}.${format}`;
            formData.append('file', blob, fileName);
            
            if (extractedSequence) {
                formData.append('extractedSequence', extractedSequence);
            }
            formData.append('format', format);

            const res = await fetch('/api/structure-files', {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) throw new Error('Failed to create structure file');

            const newFile = await res.json();

            // Update relationships
            const currentFileIds = structureFiles.map(f => f.id);
            structureFilesField.setValue([...currentFileIds, newFile.doc.id]);
            activeStructureField.setValue(newFile.doc.id);

            if (extractedSequence) {
                setSequenceValue(extractedSequence);
                setLastSyncedSequence(extractedSequence);
            }

            setStructureFiles([...structureFiles, newFile.doc]);
            setActiveStructureId(newFile.doc.id);

            return newFile.doc;
        } catch (e) {
            console.error('Error saving new structure:', e);
            toast.error('Failed to save structure file');
            return null;
        }
    }, [structureFiles, structureFilesField, activeStructureField, setSequenceValue, setLastSyncedSequence]);

    const handleUpdateActive = useCallback(async (
        ketContent: string, 
        extractedSequence: string,
        filename?: string
    ): Promise<boolean> => {
        if (!activeStructureId) return false;

        try {
            const blob = new Blob([ketContent], { type: 'application/json' });
            const formData = new FormData();
            
            // Use provided filename or default
            const fileName = filename || 'structure.ket';
            formData.append('file', blob, fileName);
            
            if (extractedSequence) {
                formData.append('extractedSequence', extractedSequence);
            }

            const res = await fetch(`/api/structure-files/${activeStructureId}`, {
                method: 'PATCH',
                body: formData,
            });

            if (!res.ok) throw new Error('Failed to update structure file');

            if (extractedSequence) {
                setSequenceValue(extractedSequence);
                setLastSyncedSequence(extractedSequence);
            }

            return true;
        } catch (e) {
            console.error('Error updating structure:', e);
            toast.error('Failed to update structure file');
            return false;
        }
    }, [activeStructureId, setSequenceValue, setLastSyncedSequence]);

    const handleUpdateSequence = useCallback(async (extractedSequence: string): Promise<boolean> => {
        if (!activeStructureId) return false;

        try {
            const res = await fetch(`/api/structure-files/${activeStructureId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    extractedSequence,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                console.error('PATCH failed:', errorData);
                throw new Error('Failed to update sequence field');
            }

            // Update sequence field
            setSequenceValue(extractedSequence);
            setLastSyncedSequence(extractedSequence);

            return true;
        } catch (e) {
            console.error('Error updating sequence:', e);
            toast.error('Failed to update sequence');
            return false;
        }
    }, [activeStructureId, setSequenceValue, setLastSyncedSequence]);

    const handleSetActive = useCallback((fileId: string) => {
        activeStructureField.setValue(fileId);
        setActiveStructureId(fileId);
    }, [activeStructureField]);

    return (
        <div className="field-type ketcher-standalone-field" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
            {label && <label className="field-label">{label}</label>}
            
            {/* Structure File Selector V2 */}
            <StructureFileSelectorV2
                structureFiles={structureFiles}
                activeStructureId={activeStructureId}
                ketcherRef={ketcherRef}
                onSaveNew={handleSaveNew}
                onUpdateActive={handleUpdateActive}
                onUpdateSequence={handleUpdateSequence}
                onLoadFile={handleLoadFile}
                onSetActive={handleSetActive}
                currentSequence={sequenceValue || ''}
                onSequenceChange={setSequenceValue}
            />

            {/* Editor Area */}
            <div style={{ height: '600px', width: '100%', position: 'relative' }}>
                <KetcherStandaloneLoader 
                    ref={ketcherRef}
                    onInit={handleKetcherInit}
                    className="h-full w-full"
                />
            </div>
            
            <div style={{ fontSize: '12px', color: '#666' }}>
                <strong>Standalone Mode</strong> | 
                Linked to: 'sequence' | Value: {sequenceValue || '(empty)'}
                {activeStructureId && ` | Active: ${activeStructureId}`}
            </div>
        </div>
    );
};
