/**
 * Types copied from Ketcher packages for standalone integration.
 * Source: ketcher-standalone/src/infrastructure/services/struct/indigoWorker.types.ts
 *         ketcher-core/src/application/ketcher.ts
 */

/**
 * Supported file formats for structure conversion.
 * From: ketcher-standalone indigoWorker.types.ts
 */
export enum SupportedFormat {
  Rxn = 'rxnfile',
  Mol = 'molfile',
  Smiles = 'smiles',
  Smarts = 'smarts',
  CML = 'cml',
  InChI = 'inchi',
  InChIAuxInfo = 'inchi-aux',
  InChIKey = 'inchi-key',
  Ket = 'ket',
  CDX = 'cdx',
  CDXML = 'cdxml',
  SDF = 'sdf',
  FASTA = 'fasta',
  SEQUENCE = 'sequence',
  SEQUENCE_3_LETTER = 'peptide-sequence-3-letter',
  IDT = 'idt',
  AXOLABS = 'axo-labs',
  HELM = 'helm',
  RDF = 'rdf',
  MonomerLibrary = 'monomer-library',
}

/**
 * Format configuration for file operations
 */
export interface FormatConfig {
  mimeType: string;
  extension: string;
  label: string;
  supportsMicro: boolean;
  supportsMacro: boolean;
}

/**
 * Map of format to configuration
 */
export const FORMAT_CONFIGS: Record<SupportedFormat, FormatConfig> = {
  [SupportedFormat.Ket]: {
    mimeType: 'application/json',
    extension: 'ket',
    label: 'KET (Ketcher JSON)',
    supportsMicro: true,
    supportsMacro: true,
  },
  [SupportedFormat.Mol]: {
    mimeType: 'chemical/x-mdl-molfile',
    extension: 'mol',
    label: 'MOL (MDL Molfile)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.CDXML]: {
    mimeType: 'application/xml',
    extension: 'cdxml',
    label: 'CDXML (ChemDraw)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.CDX]: {
    mimeType: 'chemical/x-cdx',
    extension: 'cdx',
    label: 'CDX (ChemDraw Binary)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.Smiles]: {
    mimeType: 'chemical/x-daylight-smiles',
    extension: 'smi',
    label: 'SMILES',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.Rxn]: {
    mimeType: 'chemical/x-mdl-rxnfile',
    extension: 'rxn',
    label: 'RXN (Reaction)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.CML]: {
    mimeType: 'chemical/x-cml',
    extension: 'cml',
    label: 'CML (Chemical Markup)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.InChI]: {
    mimeType: 'chemical/x-inchi',
    extension: 'inchi',
    label: 'InChI',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.InChIAuxInfo]: {
    mimeType: 'chemical/x-inchi-aux',
    extension: 'inchi-aux',
    label: 'InChI AuxInfo',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.InChIKey]: {
    mimeType: 'chemical/x-inchi-key',
    extension: 'inchi-key',
    label: 'InChI Key',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.SDF]: {
    mimeType: 'chemical/x-mdl-sdfile',
    extension: 'sdf',
    label: 'SDF (Structure Data)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.RDF]: {
    mimeType: 'chemical/x-mdl-rdfile',
    extension: 'rdf',
    label: 'RDF (Reaction Data)',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.Smarts]: {
    mimeType: 'chemical/x-daylight-smarts',
    extension: 'smarts',
    label: 'SMARTS',
    supportsMicro: true,
    supportsMacro: false,
  },
  [SupportedFormat.FASTA]: {
    mimeType: 'text/x-fasta',
    extension: 'fasta',
    label: 'FASTA',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.SEQUENCE]: {
    mimeType: 'text/plain',
    extension: 'seq',
    label: 'Sequence (1-letter)',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.SEQUENCE_3_LETTER]: {
    mimeType: 'text/plain',
    extension: 'seq3',
    label: 'Sequence (3-letter)',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.IDT]: {
    mimeType: 'text/plain',
    extension: 'idt',
    label: 'IDT',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.AXOLABS]: {
    mimeType: 'text/plain',
    extension: 'axo',
    label: 'AxoLabs',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.HELM]: {
    mimeType: 'text/x-helm',
    extension: 'helm',
    label: 'HELM',
    supportsMicro: false,
    supportsMacro: true,
  },
  [SupportedFormat.MonomerLibrary]: {
    mimeType: 'application/json',
    extension: 'json',
    label: 'Monomer Library',
    supportsMicro: false,
    supportsMacro: true,
  },
};

/**
 * Structure file interface for Payload collection
 */
export interface StructureFile {
  id: string;
  filename: string;
  format: SupportedFormat | string;
  version: number;
  extractedSequence?: string;
  createdAt: string;
  url?: string;
}

/**
 * Common export formats for the file selector dropdown
 */
export const COMMON_EXPORT_FORMATS = [
  SupportedFormat.Ket,
  SupportedFormat.CDXML,
  SupportedFormat.Mol,
  SupportedFormat.Smiles,
  SupportedFormat.FASTA,
  SupportedFormat.HELM,
] as const;

/**
 * Get formats available for export based on molecule type
 */
export function getAvailableFormats(isMacromolecule: boolean): SupportedFormat[] {
  return Object.entries(FORMAT_CONFIGS)
    .filter(([_, config]) => (isMacromolecule ? config.supportsMacro : config.supportsMicro))
    .map(([format]) => format as SupportedFormat);
}

/**
 * Get format configuration by format or extension
 */
export function getFormatByExtension(extension: string): SupportedFormat | null {
  const entry = Object.entries(FORMAT_CONFIGS).find(
    ([_, config]) => config.extension === extension.toLowerCase()
  );
  return entry ? (entry[0] as SupportedFormat) : null;
}

export type AttachmentPointName = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8';
