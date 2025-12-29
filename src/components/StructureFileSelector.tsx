'use client';

import React, { useCallback, useState } from 'react';
import { toast } from '@payloadcms/ui';
import { Button } from '@payloadcms/ui/elements/Button';
import { SelectInput } from '@payloadcms/ui/fields/Select';
import type { Ketcher } from 'ketcher-core';
import { ketToProprietary } from '../utils/convertSequence';

type FileFormat = 'ket' | 'mol' | 'fasta' | 'smiles' | 'cdxml';

const FORMAT_OPTIONS = [
  { label: 'KET (Ketcher JSON)', value: 'ket' },
  { label: 'MOL V3000', value: 'mol' },
  { label: 'FASTA', value: 'fasta' },
  { label: 'SMILES', value: 'smiles' },
  { label: 'CDXML', value: 'cdxml' },
];

interface StructureFile {
  id: string;
  filename: string;
  format: FileFormat;
  version: number;
  extractedSequence?: string;
  createdAt: string;
  url?: string;
}

interface StructureFileSelectorProps {
  structureFiles: StructureFile[];
  activeStructureId: string | null;
  ketcher: Ketcher | null;
  onSaveNew: (content: string, extractedSequence: string, format: FileFormat) => Promise<StructureFile | null>;
  onUpdateActive: (content: string, extractedSequence: string) => Promise<boolean>;
  onUpdateSequence: (extractedSequence: string) => Promise<boolean>;
  onLoadFile: (fileId: string) => void;
  onSetActive: (fileId: string) => void;
}

// Helper to get content in the selected format with timeout
async function getStructureContent(ketcher: Ketcher, format: FileFormat): Promise<string> {
  const timeoutMs = 10000;
  
  const withTimeout = (promise: Promise<string>): Promise<string> => {
    return Promise.race([
      promise,
      new Promise<string>((_, reject) => 
        setTimeout(() => reject(new Error(`Export timed out after ${timeoutMs}ms`)), timeoutMs)
      )
    ]);
  };

  // Check if we're in macro mode (polymer editor)
  const isMacroMode = (window as any).isPolymerEditorTurnedOn === true;

  try {
    switch (format) {
      case 'ket':
        return await withTimeout(ketcher.getKet());
      case 'mol':
        if (isMacroMode) {
          throw new Error('MOL format is not available for macromolecules. Use KET format instead.');
        }
        return await withTimeout(ketcher.getMolfile('v3000'));
      case 'fasta':
        return await withTimeout(ketcher.getFasta());
      case 'smiles':
        if (isMacroMode) {
          throw new Error('SMILES format is not available for macromolecules. Use KET or FASTA format instead.');
        }
        return await withTimeout(ketcher.getSmiles());
      case 'cdxml':
        if (isMacroMode) {
          throw new Error('CDXML format is not available for macromolecules. Use KET format instead.');
        }
        return await withTimeout(ketcher.getCDXml());
      default:
        return await withTimeout(ketcher.getKet());
    }
  } catch (e) {
    // Re-throw with more context if needed
    if (e instanceof Error) {
      throw e;
    }
    throw new Error(`Failed to export as ${format.toUpperCase()}`);
  }
}

export const StructureFileSelector: React.FC<StructureFileSelectorProps> = ({
  structureFiles,
  activeStructureId,
  ketcher,
  onSaveNew,
  onUpdateActive,
  onUpdateSequence,
  onLoadFile,
  onSetActive,
}) => {
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingSequence, setIsUpdatingSequence] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<FileFormat>('ket');

  const handleSaveToNewFile = useCallback(async () => {
    if (!ketcher) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    // Check if ketcher is a real instance
    const isGodProxy = (ketcher as any).__isGod === true;
    if (isGodProxy) {
      toast.error('Ketcher editor not fully initialized. Please wait and try again.');
      return;
    }

    setIsSaving(true);
    try {
      // Get content in the selected format
      const content = await getStructureContent(ketcher, selectedFormat);
      
      if (!content || content.trim() === '') {
        toast.error('No structure to save. Please draw something first.');
        setIsSaving(false);
        return;
      }

      // Extract sequence from KET for tracking (always get KET for this)
      let extractedSequence = '';
      try {
        const ketContent = selectedFormat === 'ket' ? content : await ketcher.getKet();
        extractedSequence = ketToProprietary(ketContent);
      } catch (e) {
        console.warn('Could not extract sequence:', e);
      }

      const result = await onSaveNew(content, extractedSequence, selectedFormat);
      if (result) {
        toast.success(`Saved as ${selectedFormat.toUpperCase()} file`);
      }
    } catch (e) {
      console.error('Error saving structure:', e);
      const errorMsg = e instanceof Error ? e.message : 'Failed to save structure file';
      toast.error(errorMsg);
    } finally {
      setIsSaving(false);
    }
  }, [ketcher, onSaveNew, selectedFormat]);

  const handleUpdateActiveFile = useCallback(async () => {
    if (!ketcher) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    if (!activeStructureId) {
      toast.error('No active structure file to update');
      return;
    }

    setIsUpdating(true);
    try {
      // Always update with KET format
      const content = await getStructureContent(ketcher, 'ket');
      
      if (!content || content.trim() === '') {
        toast.error('No structure to save. Please draw something first.');
        setIsUpdating(false);
        return;
      }

      // Extract sequence
      const extractedSequence = ketToProprietary(content);

      const success = await onUpdateActive(content, extractedSequence);
      if (success) {
        toast.success('Structure file updated');
      }
    } catch (e) {
      console.error('Error updating structure:', e);
      const errorMsg = e instanceof Error ? e.message : 'Failed to update structure file';
      toast.error(errorMsg);
    } finally {
      setIsUpdating(false);
    }
  }, [ketcher, activeStructureId, onUpdateActive]);

  const handleUpdateSequence = useCallback(async () => {
    if (!ketcher) {
      toast.error('Ketcher editor not initialized');
      return;
    }

    if (!activeStructureId) {
      toast.error('No active structure file to update');
      return;
    }

    setIsUpdatingSequence(true);
    try {
      // Get KET to extract sequence
      const content = await getStructureContent(ketcher, 'ket');
      
      if (!content || content.trim() === '') {
        toast.error('No structure in editor.');
        setIsUpdatingSequence(false);
        return;
      }

      // Extract sequence
      const extractedSequence = ketToProprietary(content);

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
      console.error('Error updating sequence:', e);
      const errorMsg = e instanceof Error ? e.message : 'Failed to update sequence';
      toast.error(errorMsg);
    } finally {
      setIsUpdatingSequence(false);
    }
  }, [ketcher, activeStructureId, onUpdateSequence]);

  const handleLoadFile = useCallback((fileId: string) => {
    onLoadFile(fileId);
    onSetActive(fileId);
  }, [onLoadFile, onSetActive]);

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="field-type group-field group-field--within-row">
      <div className="group-field__wrap">
        <div className="section-title">
          <h3>Structure Files</h3>
        </div>

        {/* File List */}
        <div className="field-type array-field">
          {structureFiles.length > 0 ? (
            <div className="array-field__rows">
              {structureFiles.map((file) => (
                <div
                  key={file.id}
                  className={`array-field__row ${file.id === activeStructureId ? 'array-field__row--selected' : ''}`}
                >
                  <div className="array-field__row-header">
                    <input
                      type="radio"
                      name="activeStructure"
                      checked={file.id === activeStructureId}
                      onChange={() => onSetActive(file.id)}
                    />
                    <span className="array-field__row-label">
                      {file.filename || `structure_v${file.version}.${file.format}`}
                    </span>
                    <span className="field-description">
                      {file.format.toUpperCase()} · {formatDate(file.createdAt)}
                    </span>
                    <Button
                      buttonStyle="secondary"
                      size="small"
                      onClick={() => handleLoadFile(file.id)}
                    >
                      Load
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="field-description">
              No structure files yet. Draw a structure and save.
            </div>
          )}
        </div>

        {/* Save Controls */}
        <div className="field-type row">
          <div className="field-type select">
            <SelectInput
              path="saveFormat"
              name="saveFormat"
              options={FORMAT_OPTIONS}
              value={selectedFormat}
              onChange={(e) => setSelectedFormat((e as any).value || 'ket')}
            />
          </div>
          <Button
            buttonStyle="primary"
            size="medium"
            onClick={handleSaveToNewFile}
            disabled={isSaving || !ketcher}
          >
            {isSaving ? 'Saving...' : 'Save to New File'}
          </Button>
          {activeStructureId && (
            <>
              <Button
                buttonStyle="secondary"
                size="medium"
                onClick={handleUpdateActiveFile}
                disabled={isUpdating || !ketcher}
              >
                {isUpdating ? 'Updating...' : 'Update Active'}
              </Button>
              <Button
                buttonStyle="secondary"
                size="medium"
                onClick={handleUpdateSequence}
                disabled={isUpdatingSequence || !ketcher}
              >
                {isUpdatingSequence ? 'Updating...' : 'Update Sequence'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
