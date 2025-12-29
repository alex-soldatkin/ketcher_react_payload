'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { toast } from '@payloadcms/ui';
import { Button } from '@payloadcms/ui/elements/Button';
import { SelectInput } from '@payloadcms/ui/fields/Select';
import { TextInput } from '@payloadcms/ui/fields/Text';
import { ItemCardGrid } from '@payloadcms/ui';
import { 
  SupportedFormat, 
  FORMAT_CONFIGS, 
  COMMON_EXPORT_FORMATS,
  StructureFile 
} from '../../../types/ketcher';
import type { KetcherStandaloneRef } from '../KetcherStandaloneWrapper';

import { ketToProprietary, proprietaryToKet, proprietaryToFasta } from '../../../utils/convertSequence';
import { proprietaryToHelm } from '../../../utils/convertHelm';
import { extractSequenceFromKet } from './utils/sequence';


interface StructureFileSelectorV2Props {
  structureFiles: StructureFile[];
  activeStructureId: string | null;
  ketcherRef: React.RefObject<KetcherStandaloneRef | null>;
  onSaveNew: (content: string, extractedSequence: string, format: string, filename?: string) => Promise<StructureFile | null>;
  onUpdateActive: (content: string, extractedSequence: string, filename?: string) => Promise<boolean>;
  onUpdateSequence: (extractedSequence: string) => Promise<boolean>;
  onLoadFile: (fileId: string) => void;
  onSetActive: (fileId: string) => void;
  currentSequence?: string;
  onSequenceChange?: (value: string) => void;
}

export const StructureFileSelectorV2: React.FC<StructureFileSelectorV2Props> = ({
  structureFiles,
  activeStructureId,
  ketcherRef,
  onSaveNew,
  onUpdateActive,
  onUpdateSequence,
  onLoadFile,
  onSetActive,
  currentSequence,
  onSequenceChange,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<SupportedFormat>(SupportedFormat.Ket);
  const [filename, setFilename] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingSequence, setIsUpdatingSequence] = useState(false);
  const [isCreatingBlank, setIsCreatingBlank] = useState(false);

  // Get available formats based on molecule mode
  const getAvailableFormats = useCallback(() => {
    const isMacro = ketcherRef.current?.isMacromoleculeMode() || false;
    return COMMON_EXPORT_FORMATS.filter(format => {
      const config = FORMAT_CONFIGS[format];
      return isMacro ? config.supportsMacro : config.supportsMicro;
    });
  }, [ketcherRef]);

  // Sync selected format and filename with active file
  useEffect(() => {
    if (activeStructureId && structureFiles.length > 0) {
      const activeFile = structureFiles.find(f => f.id === activeStructureId);
      if (activeFile) {
        // Set filename
        if (activeFile.filename) {
          setFilename(activeFile.filename);
        }
        
        // Map format - handle both extension strings and SupportedFormat enum values
        if (activeFile.format) {
          const formatValue = activeFile.format;
          
          // Check if it's already a SupportedFormat enum value
          if (Object.values(SupportedFormat).includes(formatValue as SupportedFormat)) {
            setSelectedFormat(formatValue as SupportedFormat);
          } else {
            // It's an extension string, map it to SupportedFormat
            const formatMap: Record<string, SupportedFormat> = {
              'ket': SupportedFormat.Ket,
              'mol': SupportedFormat.Mol,
              'v3000': SupportedFormat.Mol,
              'rxn': SupportedFormat.Rxn,
              'smiles': SupportedFormat.Smiles,
              'smi': SupportedFormat.Smiles,
              'smarts': SupportedFormat.Smarts,
              'inchi': SupportedFormat.InChI,
              'inchi-aux': SupportedFormat.InChIAuxInfo,
              'inchiaux': SupportedFormat.InChIAuxInfo,
              'inchi-key': SupportedFormat.InChIKey,
              'inchikey': SupportedFormat.InChIKey,
              'cml': SupportedFormat.CML,
              'cdxml': SupportedFormat.CDXML,
              'cdx': SupportedFormat.CDX,
              'sdf': SupportedFormat.SDF,
              'fasta': SupportedFormat.FASTA,
              'seq': SupportedFormat.SEQUENCE,
              'seq3': SupportedFormat.SEQUENCE_3_LETTER,
              'idt': SupportedFormat.IDT,
              'axo': SupportedFormat.AXOLABS,
              'helm': SupportedFormat.HELM,
              'rdf': SupportedFormat.RDF,
            };
            
            const mappedFormat = formatMap[formatValue.toLowerCase()];
            if (mappedFormat) {
              setSelectedFormat(mappedFormat);
            }
          }
        }
      }
    }
  }, [activeStructureId, structureFiles]);

  const handleSaveNew = useCallback(async () => {
    if (!ketcherRef.current) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    setIsSaving(true);
    try {
      // Get content in the selected export format
      const content = selectedFormat === SupportedFormat.Ket 
        ? await ketcherRef.current.getStructure(SupportedFormat.Ket)
        : await ketcherRef.current.getStructure(selectedFormat);
      
      // Always get KET for sequence extraction
      const ketContent = selectedFormat === SupportedFormat.Ket
        ? content
        : await ketcherRef.current.getStructure(SupportedFormat.Ket);
      
      const extractedSequence = extractSequenceFromKet(ketContent);
      
      const formatConfig = FORMAT_CONFIGS[selectedFormat];
      // Pass filename if user has edited it
      const result = await onSaveNew(
        content, 
        extractedSequence, 
        formatConfig.extension,
        filename || undefined
      );
      
      if (result) {
        toast.success(`Saved as ${formatConfig.label}`);
        // Update filename state with the actual saved filename
        setFilename(result.filename);
      }
    } catch (e) {
      console.error('Save failed:', e);
      toast.error('Failed to save structure');
    } finally {
      setIsSaving(false);
    }
  }, [ketcherRef, selectedFormat, filename, onSaveNew]);

  const handleUpdateActive = useCallback(async () => {
    if (!ketcherRef.current) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    if (!activeStructureId) {
      toast.error('No active structure file to update');
      return;
    }

    setIsSaving(true);
    try {
      // Get KET content for updates (native format)
      const ketContent = await ketcherRef.current.getStructure(SupportedFormat.Ket);
      const extractedSequence = extractSequenceFromKet(ketContent);
      
      // Get the active file to check if filename changed
      const activeFile = structureFiles.find(f => f.id === activeStructureId);
      const filenameChanged = activeFile && filename !== activeFile.filename;
      
      const success = await onUpdateActive(
        ketContent, 
        extractedSequence,
        filenameChanged ? filename : undefined
      );
      if (success) {
        toast.success('Structure updated');
      }
    } catch (e) {
      console.error('Update failed:', e);
      toast.error('Failed to update structure');
    } finally {
      setIsSaving(false);
    }
  }, [ketcherRef, activeStructureId, structureFiles, filename, onUpdateActive]);

  const handleUpdateSequence = useCallback(async () => {
    if (!ketcherRef.current) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    if (!activeStructureId) {
      toast.error('No active structure file to update');
      return;
    }

    setIsUpdatingSequence(true);
    try {
      // Get KET content to extract sequence
      const ketContent = await ketcherRef.current.getStructure(SupportedFormat.Ket);
      
      console.log('[StructureFileSelectorV2] Got KET content, length:', ketContent?.length);
      
      // Use the proper conversion utility with debug logging
      const extractedSequence = ketToProprietary(ketContent);
      
      console.log('[StructureFileSelectorV2] Extracted sequence:', extractedSequence);
      
      if (!extractedSequence || extractedSequence.trim() === '') {
        toast.error('No sequence found in structure');
        setIsUpdatingSequence(false);
        return;
      }

      const success = await onUpdateSequence(extractedSequence);
      if (success) {
        toast.success(`Sequence updated: ${extractedSequence}`);
      }
    } catch (e) {
      console.error('Update sequence failed:', e);
      toast.error('Failed to update sequence');
    } finally {
      setIsUpdatingSequence(false);
    }
  }, [ketcherRef, activeStructureId, onUpdateSequence]);

  const handleNewBlank = useCallback(async () => {
    if (!ketcherRef.current) return;

    setIsCreatingBlank(true);
    try {
      // Get current mode
      const isMacro = ketcherRef.current.isMacromoleculeMode();
      
      // Use pre-defined empty KET structure instead of calling getStructure
      // to avoid race condition
      const emptyKet = isMacro 
        ? '{"root":{"nodes":[]}}' 
        : '{"root":{"nodes":[]}}';
      
      // Clear the editor
      await ketcherRef.current.clear();
      
      // Small delay to ensure clear completes
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Save as new file with blank sequence
      const newFile = await onSaveNew(emptyKet, '', SupportedFormat.Ket);
      
      if (newFile) {
        toast.success(`Created blank structure: ${newFile.filename}`);
        setFilename(newFile.filename);
        setSelectedFormat(SupportedFormat.Ket);
      }
    } catch (e) {
      console.error('New blank failed:', e);
      toast.error('Failed to create blank structure');
    } finally {
      setIsCreatingBlank(false);
    }
  }, [ketcherRef, onSaveNew]);

  const availableFormats = getAvailableFormats();
  const formatOptions = availableFormats.map(format => ({
    label: FORMAT_CONFIGS[format].label,
    value: format,
  }));

  const structureFileOptions = structureFiles.map(file => ({
    label: file.filename || file.id || 'Untitled',
    value: file.id,
  }));

  const handleViewStructure = useCallback(async () => {
    console.warn('[StructureFileSelectorV2] handleViewStructure called');
    
    if (!currentSequence || !ketcherRef.current) return;

    try {
      // Generate KET JSON from sequence
      const ketContent = proprietaryToKet(currentSequence);
      console.warn('[StructureFileSelectorV2] Generated ketContent length:', ketContent?.length);
      
      if (ketContent) {
        // Auto-save strategy:
        // 1. Save as new file immediately
        // 2. Set as active
        // This ensures persistence and prevents "hijacking" by stale active files.
        
        // simple timestamp
        const timestamp = new Date().getTime();
        const autoFilename = `Sequence-${timestamp}.ket`;
        
        setIsSaving(true); // Show loading state
        
        const newFile = await onSaveNew(
             ketContent,
             currentSequence,
             'ket',
             autoFilename
        );
        
        setIsSaving(false);

        if (newFile) {
            console.warn('[StructureFileSelectorV2] Auto-saved sequence file:', newFile.id);
            // Set the new file as active. 
            // The parent component should react to this change and load the file content into Ketcher.
            onSetActive(newFile.id);
            toast.success("Sequence generated and loaded");
        } else {
            toast.error("Failed to save sequence file");
        }

      } else {
        console.warn('[StructureFileSelectorV2] proprietaryToKet returned empty content');
        toast.error("Could not generate KET from sequence");
      }

    } catch (e) {
      console.error("Error viewing structure:", e);
      toast.error("Error processing sequence");
      setIsSaving(false);
    }
  }, [currentSequence, ketcherRef, onSaveNew, onSetActive]);

  const handleViewHelm = useCallback(async () => {
    console.warn('[StructureFileSelectorV2] handleViewHelm called');
    
    if (!currentSequence || !ketcherRef.current) return;

    try {
      // Generate HELM string from sequence
      const helmContent = proprietaryToHelm(currentSequence);
      console.warn('[StructureFileSelectorV2] Generated HELM:', helmContent);
      
      if (helmContent) {
        // Auto-save strategy similar to KET
        const timestamp = new Date().getTime();
        const autoFilename = `Sequence-HELM-${timestamp}.helm`;
        
        setIsSaving(true);
        
        // Save HELM content directly
        const newFile = await onSaveNew(
             helmContent,
             currentSequence,
             'helm', // Use HELM format
             autoFilename
        );
        
        setIsSaving(false);

        if (newFile) {
            console.warn('[StructureFileSelectorV2] Auto-saved HELM file:', newFile.id);
            onSetActive(newFile.id);
            toast.success("HELM generated and loaded");
        } else {
            toast.error("Failed to save HELM file");
        }

      } else {
        console.warn('[StructureFileSelectorV2] proprietaryToHelm returned empty content');
        toast.error("Could not generate HELM from sequence");
      }
    } catch (e) {
      console.error("Error viewing HELM:", e);
      toast.error("Error processing sequence to HELM");
      setIsSaving(false);
    }
  }, [currentSequence, ketcherRef, onSaveNew, onSetActive]);


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Sequence Field */}
      {typeof currentSequence !== 'undefined' && (
        <div style={{
          padding: '16px',
          border: '1px solid var(--theme-elevation-200)',
          borderRadius: '4px',
          backgroundColor: 'var(--theme-elevation-50)',
          display: 'flex',
          gap: '12px',
          alignItems: 'center', // Changed to center for vertical alignment
        }}>
          <div style={{ flex: '1' }}>
            <TextInput
              path="extractedSequence" // Virtual path
              label="Sequence"
              value={currentSequence}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onSequenceChange?.(e.target.value)}
              description="extracted sequence from structure"
            />
          </div>

          <div style={{ paddingTop: '8px', display: 'flex', gap: '8px' }}> 
             <Button
              buttonStyle="secondary"
              size="medium"
              onClick={handleViewStructure}
              disabled={!currentSequence || !ketcherRef.current}
            >
              View Structure
            </Button>

            <Button
              buttonStyle="secondary"
              size="medium"
              onClick={handleViewHelm}
              disabled={!currentSequence || !ketcherRef.current}
            >
              View via HELM
            </Button>
          </div>
        </div>
      )}

      {/* Controls Container */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '16px',
        border: '1px solid var(--theme-elevation-200)',
        borderRadius: '4px',
      }}>
        {/* Row 1: Inputs */}
        <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
          {/* Active Structure Selector */}
          <div style={{ flex: '1', minWidth: '0' }}>
            {structureFileOptions.length > 0 && (
              <SelectInput
                path="activeStructureSelector"
                name="activeStructureSelector"
                label="Active Structure"
                options={structureFileOptions}
                value={activeStructureId || ''}
                onChange={(option) => {
                  const newId = (option as any).value;
                  if (newId && newId !== activeStructureId) {
                    onSetActive(newId);
                  }
                }}
              />
            )}
          </div>

          <div style={{ flex: '1', minWidth: '0' }}>
            <TextInput
              path="filename"
              label="Filename"
              value={filename}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilename(e.target.value)}
            />
          </div>

          <div style={{ flex: '1', minWidth: '0' }}>
            <SelectInput
              path="saveFormat"
              name="saveFormat"
              label="Export Format"
              options={formatOptions}
              value={selectedFormat}
              onChange={(option) => setSelectedFormat((option as any).value || SupportedFormat.Ket)}
            />
          </div>
        </div>

        {/* Row 2: Buttons */}
        <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
          {activeStructureId && (
            <div style={{ flex: '1', display: 'flex' }}>
              <Button
                buttonStyle="secondary"
                size="medium"
                onClick={handleUpdateActive}
                disabled={isSaving}
                className="w-full"
              >
                {isSaving ? 'Updating...' : 'Update Active'}
              </Button>
            </div>
          )}

          <div style={{ flex: '1', display: 'flex' }}>
            <Button
              buttonStyle="primary"
              size="medium"
              onClick={handleSaveNew}
              disabled={isSaving}
              className="w-full"
            >
              {isSaving ? 'Saving...' : 'Save New'}
            </Button>
          </div>

          <div style={{ flex: '1', display: 'flex' }}>
            <Button
              buttonStyle="secondary"
              size="medium"
              onClick={handleNewBlank}
              disabled={isCreatingBlank || isSaving}
              className="w-full"
            >
              {isCreatingBlank ? 'Creating...' : 'New Blank'}
            </Button>
          </div>
          
          {activeStructureId && (
             <div style={{ flex: '1', display: 'flex' }}>
               <Button
                  buttonStyle="secondary"
                  size="medium"
                  onClick={handleUpdateSequence}
                  disabled={isUpdatingSequence}
                  className="w-full"
                >
                  {isUpdatingSequence ? 'Updating...' : 'Update Sequence'}
                </Button>
             </div>
          )}
        </div>

        {/* Info Text */}
        <div style={{ 
          fontSize: '11px', 
          color: 'var(--theme-elevation-500)',
          padding: '0 4px',
          marginTop: '4px',
        }}>
          Mode: {ketcherRef.current?.isMacromoleculeMode() ? 'Macromolecule' : 'Micromolecule'}
          {' • '}
          {availableFormats.length} format{availableFormats.length !== 1 ? 's' : ''} available
        </div>
      </div>
    </div>
  );
};
