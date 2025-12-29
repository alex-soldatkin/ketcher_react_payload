'use client';

import { useField, toast } from '@payloadcms/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { KetcherLoader } from '../../KetcherLoader';
import { StructureFileSelector } from '../../StructureFileSelector';
import type { Ketcher } from 'ketcher-core';

interface StructureFile {
    id: string;
    filename: string;
    format: 'ket' | 'mol' | 'fasta' | 'smiles' | 'cdxml';
    version: number;
    extractedSequence?: string;
    createdAt: string;
    url?: string;
}

type Props = {
    path: string;
    label?: string; 
};

export const KetcherField: React.FC<Props> = ({ path, label }) => {
    // Access sibling fields
    const sequenceField = useField<string>({ path: 'sequence' });
    const activeStructureField = useField<string | { id: string } | null>({ path: 'activeStructure' });
    const structureFilesField = useField<(string | StructureFile)[]>({ path: 'structureFiles' });
    const lastSyncedSequenceField = useField<string>({ path: 'lastSyncedSequence' });

    const sequenceValue = sequenceField.value;
    const setSequenceValue = sequenceField.setValue;
    const setLastSyncedSequence = lastSyncedSequenceField.setValue;

    const [ketcher, setKetcher] = useState<Ketcher | null>(null);
    const [structureFiles, setStructureFiles] = useState<StructureFile[]>([]);
    const [activeStructureId, setActiveStructureId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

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

            // Files could be IDs or populated objects
            const populatedFiles: StructureFile[] = [];
            for (const file of files) {
                if (typeof file === 'object' && 'id' in file) {
                    populatedFiles.push(file as StructureFile);
                } else if (typeof file === 'string') {
                    // Need to fetch the file data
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
            if (!ketcher || !activeStructureId || isLoading) return;

            setIsLoading(true);
            try {
                console.log('Loading active structure:', activeStructureId);
                
                // First fetch the document to get the file URL
                const docRes = await fetch(`/api/structure-files/${activeStructureId}`);
                if (!docRes.ok) {
                    throw new Error('Failed to fetch structure file document');
                }
                
                const doc = await docRes.json();
                console.log('Structure file document:', doc);
                
                // Payload uploads have a 'url' field pointing to the file
                const fileUrl = doc.url;
                if (!fileUrl) {
                    throw new Error('No file URL in document');
                }
                
                // Fetch the actual file content
                const fileRes = await fetch(fileUrl);
                if (!fileRes.ok) {
                    throw new Error('Failed to fetch file content');
                }
                
                const content = await fileRes.text();
                if (content) {
                    await ketcher.setMolecule(content);
                    toast.success('Structure loaded');
                }
            } catch (e) {
                console.error('Failed to load structure:', e);
                toast.error('Failed to load structure file');
            } finally {
                setIsLoading(false);
            }
        };

        loadActiveStructure();
    }, [ketcher, activeStructureId]);

    const handleKetcherInit = useCallback((ketcherInstance: Ketcher) => {
        setKetcher(ketcherInstance);
    }, []);

    const handleLoadFile = useCallback(async (fileId: string) => {
        if (!ketcher) {
            toast.error('Ketcher editor not initialized');
            return;
        }

        setIsLoading(true);
        try {
            console.log('Loading file:', fileId);
            
            // First fetch the document to get the file URL
            const docRes = await fetch(`/api/structure-files/${fileId}`);
            if (!docRes.ok) {
                throw new Error('Failed to fetch structure file document');
            }
            
            const doc = await docRes.json();
            const fileUrl = doc.url;
            if (!fileUrl) {
                throw new Error('No file URL in document');
            }
            
            // Fetch the actual file content
            const fileRes = await fetch(fileUrl);
            if (!fileRes.ok) {
                throw new Error('Failed to fetch file content');
            }
            
            const content = await fileRes.text();
            if (content) {
                await ketcher.setMolecule(content);
                toast.success('Structure loaded');
            } else {
                toast.error('Empty file content');
            }
        } catch (e) {
            console.error('Failed to load structure:', e);
            toast.error('Failed to load structure file');
        } finally {
            setIsLoading(false);
        }
    }, [ketcher]);

    const handleSaveNew = useCallback(async (content: string, extractedSequence: string, format: string = 'ket'): Promise<StructureFile | null> => {
        console.log('=== handleSaveNew called ===');
        console.log('content length:', content?.length);
        console.log('extractedSequence:', extractedSequence);
        console.log('format:', format);
        
        try {
            // Calculate next version
            const maxVersion = structureFiles.reduce((max, f) => Math.max(max, f.version || 0), 0);
            const newVersion = maxVersion + 1;
            console.log('Creating file version:', newVersion);

            // Determine MIME type and extension based on format
            const formatConfig: Record<string, { mimeType: string; ext: string }> = {
                ket: { mimeType: 'application/json', ext: 'ket' },
                mol: { mimeType: 'chemical/x-mdl-molfile', ext: 'mol' },
                fasta: { mimeType: 'text/plain', ext: 'fasta' },
                smiles: { mimeType: 'text/plain', ext: 'smi' },
                cdxml: { mimeType: 'application/xml', ext: 'cdxml' },
            };
            const config = formatConfig[format] || formatConfig.ket;

            // Create file blob
            const blob = new Blob([content], { type: config.mimeType });
            const formData = new FormData();
            formData.append('file', blob, `structure_v${newVersion}.${config.ext}`);
            formData.append('format', format);
            formData.append('version', String(newVersion));
            if (extractedSequence) {
                formData.append('extractedSequence', extractedSequence);
            }

            console.log('POSTing to /api/structure-files...');
            const res = await fetch('/api/structure-files', {
                method: 'POST',
                body: formData,
            });

            console.log('Response status:', res.status);
            if (!res.ok) {
                const errorText = await res.text();
                console.error('POST failed:', errorText);
                throw new Error('Failed to create structure file');
            }

            const newFile = await res.json();
            console.log('New file created:', newFile);

            // Update the structureFiles relationship
            const currentFileIds = structureFiles.map(f => f.id);
            console.log('Updating structureFiles field...');
            structureFilesField.setValue([...currentFileIds, newFile.doc.id]);

            // Set as active structure
            console.log('Setting activeStructure...');
            activeStructureField.setValue(newFile.doc.id);

            // Update sequence field
            console.log('Updating sequence field with:', extractedSequence);
            if (extractedSequence) {
                setSequenceValue(extractedSequence);
                setLastSyncedSequence(extractedSequence);
                console.log('Sequence field updated!');
            } else {
                console.log('No extracted sequence to set');
            }

            // Refresh local state
            setStructureFiles([...structureFiles, newFile.doc]);
            setActiveStructureId(newFile.doc.id);

            console.log('=== handleSaveNew complete ===');
            return newFile.doc;
        } catch (e) {
            console.error('Error saving new structure:', e);
            toast.error('Failed to save structure file');
            return null;
        }
    }, [structureFiles, structureFilesField, activeStructureField, setSequenceValue, setLastSyncedSequence]);

    const handleUpdateActive = useCallback(async (ketContent: string, extractedSequence: string): Promise<boolean> => {
        if (!activeStructureId) return false;

        try {
            // Create file blob
            const blob = new Blob([ketContent], { type: 'application/json' });
            const formData = new FormData();
            formData.append('file', blob, 'structure.ket');
            if (extractedSequence) {
                formData.append('extractedSequence', extractedSequence);
            }

            const res = await fetch(`/api/structure-files/${activeStructureId}`, {
                method: 'PATCH',
                body: formData,
            });

            if (!res.ok) {
                throw new Error('Failed to update structure file');
            }

            // Update sequence field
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
            const formData = new FormData();
            formData.append('extractedSequence', extractedSequence);

            const res = await fetch(`/api/structure-files/${activeStructureId}`, {
                method: 'PATCH',
                body: formData,
            });

            if (!res.ok) {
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
        <div className="field-type ketcher-field" style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
            {label && <label className="field-label">{label}</label>}
            
            {/* Structure File Selector */}
            <StructureFileSelector
                structureFiles={structureFiles}
                activeStructureId={activeStructureId}
                ketcher={ketcher}
                onSaveNew={handleSaveNew}
                onUpdateActive={handleUpdateActive}
                onUpdateSequence={handleUpdateSequence}
                onLoadFile={handleLoadFile}
                onSetActive={handleSetActive}
            />

            {/* Editor Area */}
            <div style={{ height: '600px', width: '100%', position: 'relative' }}>
                <KetcherLoader 
                    onInit={handleKetcherInit}
                    className="h-full w-full"
                />
            </div>
            
            <div style={{ fontSize: '12px', color: '#666' }}>
                Linked to field: 'sequence' | Current Value: {sequenceValue || '(empty)'}
                {activeStructureId && ` | Active File: ${activeStructureId}`}
            </div>
        </div>
    );
};
