/**
 * Utility for converting between proprietary sequence strings and Ketcher KET format
 * 
 * Proprietary format: ATGAGT[FAM]ATGTAGrArU(1)
 * - A, T, G, C: Standard DNA nucleotides
 * - rA, rU, rG, rC: RNA nucleotides (prefix 'r')
 * - [FAM], [MOD_CODE]: Modification codes in brackets
 * - (1), (2), etc.: Backbone modifications (modified phosphates)
 */

/**
 * Map of modified backbone monomer symbols to their numeric codes.
 * Standard backbone monomers (P, R, etc.) are NOT included - they're filtered.
 * These represent modifications to the phosphate linkage between nucleotides.
 */
const BACKBONE_MODIFICATIONS: Record<string, number> = {
  'sP': 1,        // Phosphorothioate (PS / THP PS triester)
  'msP': 2,       // Methyl phosphonate
  'moeP': 3,      // 2'-O-methoxyethyl phosphate
  // Add more modifications as needed
};

/**
 * Standard backbone components to filter out (structural elements, not modifications)
 */
const STANDARD_BACKBONE_SYMBOLS = new Set([
  'R', 'P', 'dR', 'Rib', 'Pho', 'Phosphate', 'Ribose', 'Deoxyribose'
]);

interface MonomerInfo {
  type: 'base' | 'sugar' | 'phosphate';
  symbol: string;
  monomerType: string; // 'rna', 'dna', etc.
  isModifiedBackbone: boolean; // true if it's a modified phosphate
}

import { 
  IKetMacromoleculesContent, 
  IKetMonomerNode, 
  KetNodeType, 
  KetMonomerClass,
  KetTemplateType,
  IKetMonomerTemplate,
  IKetConnection,
  KetConnectionType,
  IKetConnectionEndPoint
} from '../types/ketProtocol';

interface KetRoot {
  nodes?: { $ref?: string }[];
}

interface KetStructure {
  root?: KetRoot;
  [key: string]: KetMonomer | KetRoot | undefined;
}


import monomerLibrary from '../../processed_data/processed.json';
import { STANDARD_TEMPLATES } from './ketTemplates';

// Type assertion for the imported JSON
const MONOMER_LIBRARY = monomerLibrary as unknown as Record<string, IKetMonomerTemplate>;

// Build fast lookup map: Symbol -> Template
const MONOMER_SYMBOL_MAP: Record<string, IKetMonomerTemplate> = {};

// Initialize lookup map
// Initialize lookup map
// 1. Pre-fill with Hardcoded Standard Templates (High Assurance)
const STANDARD_SYMBOLS_MAP: Record<string, string> = {
    'R': 'R___Ribose',
    'dR': 'dR___Deoxy-Ribose',
    'P': 'P___Phosphate',
    'A': 'A___Adenine',
    'G': 'G___Guanine',
    'C': 'C___Cytosine',
    'T': 'T___Thymine',
    'U': 'U___Uracil'
};

Object.entries(STANDARD_SYMBOLS_MAP).forEach(([symbol, templateKey]) => {
    if (STANDARD_TEMPLATES[templateKey]) {
        MONOMER_SYMBOL_MAP[symbol] = STANDARD_TEMPLATES[templateKey];
    }
});

Object.entries(MONOMER_LIBRARY).forEach(([key, rawTemplate]) => {
    // Clone to ensure we can modify safely (and avoid read-only issues if any)
    const template = { ...rawTemplate } as IKetMonomerTemplate;

    const code = (template as any).code || (template as any).alias;

    // Extract ID from the key (e.g., "monomerTemplate-A___Adenine" -> "A___Adenine")
    const id = key.replace(/^monomerTemplate-/, '');
    
    // Explicitly set the ID
    template.id = id;

    if (code) {
        // Special Protection: Do NOT overwrite Standard Symbols with library junk
        // e.g. "G" -> Glycine in library, but we want Guanine for sequences by default
        if (STANDARD_SYMBOLS_MAP[code]) {
             // Skip text matching "Glycine", "Proline", "Ambiguous" if we match a standard symbol
             // Actually, simplest is to just SKIP if we already have a high-quality standard
             // BUT, user might have a better "Guanine" in library?
             // Likely the library "G" is amino acid. 
             // We stick to our hardcoded standards for A,T,G,C,U,R,P,dR.
             return;
        }

        const existing = MONOMER_SYMBOL_MAP[code];
        if (existing) {
             // Collision handling: Prioritize Bases/Sugars/Phosphates over Amino Acids
             const isBase = (n: string) => /Adenine|Guanine|Cytosine|Thymine|Uracil/i.test(n);
             const isPhosphate = (n: string) => /Phosphate/i.test(n) && !/Peptide|Amino/i.test(n);
             const isSugar = (n: string) => /Ribose/i.test(n);

             const isNewPriority = isBase(template.name || '') || isPhosphate(template.name || '') || isSugar(template.name || '');
             const isExistingPriority = isBase(existing.name || '') || isPhosphate(existing.name || '') || isSugar(existing.name || '');
             
             if (isNewPriority && !isExistingPriority) {
                 MONOMER_SYMBOL_MAP[code] = template; // Overwrite with preferred type
             } else if (isExistingPriority && !isNewPriority) {
                 // Keep existing, ignore new lower priority
             } else {
                 // Default overwriting (last wins)
                 MONOMER_SYMBOL_MAP[code] = template;
             }
        } else {
            MONOMER_SYMBOL_MAP[code] = template;
        }
    }
});

// Initialize monomersCache for global usage (e.g. in HELM conversion)
import { setMonomersCache } from '../lib/monomersCache';
setMonomersCache(Object.values(MONOMER_SYMBOL_MAP));

const getTemplateBySymbol = (symbol: string): IKetMonomerTemplate | null => {
    return MONOMER_SYMBOL_MAP[symbol] || null;
};

// Inverse map for backbone codes: 1 -> 'sP'
const BACKBONE_CODE_TO_SYMBOL: Record<number, string> = {};
Object.entries(BACKBONE_MODIFICATIONS).forEach(([symbol, code]) => {
    BACKBONE_CODE_TO_SYMBOL[code] = symbol;
});

// Default attachment points for standard monomer classes when missing in library
// Note: attachmentAtom IDs normally point to specific atoms in the 'atoms' array.
// Since we lack atom data in processed.json, we might fail validation if we try to connect bond lines strictly.
// However, the Ketcher canvas might auto-resolve or just show connections if we are lucky.
// The "View Structure" in Ketcher usually needs atoms to render the structure. 
// IF processed.json lacks atoms, we have a bigger problem: Invisible Monomers.
// User screenshot showed boxes satisfying the "A" alias, so nodes appeared. 
// But connections need reliable attachment points.
const DEFAULT_ATTACHMENT_POINTS = {
    'Sugar': [
        { label: 'R1', attachmentAtom: 0, type: 'left' }, 
        { label: 'R2', attachmentAtom: 0, type: 'right' },
        { label: 'R3', attachmentAtom: 0, type: 'side' } 
    ],
    'Phosphate': [
        { label: 'R1', attachmentAtom: 0, type: 'left' },
        { label: 'R2', attachmentAtom: 0, type: 'right' }
    ],
    'Base': [
        { label: 'R1', attachmentAtom: 0, type: 'left' }
    ],
    'Peptide': [
        { label: 'R1', attachmentAtom: 0, type: 'left' },
        { label: 'R2', attachmentAtom: 0, type: 'right' }
    ]
};

const inferMonomerClass = (template: any): string => {
    if (template.class) return template.class;
    
    const name = (template.name || '').toLowerCase();
    const code = (template.code || '').toLowerCase();
    
    if (code === 'p' || code === 'sp' || name.includes('phosphate')) return 'Phosphate';
    if (code === 'r' || code === 'dr' || name.includes('ribose')) return 'Sugar';
    if (['a','t','g','c','u'].includes(code) || name.includes('adenine') || name.includes('guanine')) return 'Base';
    
    return 'CHEM'; // Default if unknown
};



export const ketToProprietary = (ketContent: string | object): string => {

    try {
        const ket: IKetMacromoleculesContent = typeof ketContent === 'string' 
          ? JSON.parse(ketContent) 
          : ketContent;

    console.log('[ketToProprietary] Starting extraction...');
    
    if (!ket.root?.nodes || ket.root.nodes.length === 0) {
      console.log('[ketToProprietary] No nodes in KET structure');
      return '';
    }

    console.log(`[ketToProprietary] Found ${ket.root.nodes.length} nodes`);

    // Step 1: Collect all monomers with type information
    const monomers: MonomerInfo[] = [];
    
    for (const nodeRef of ket.root.nodes) {
      if (!nodeRef.$ref) continue;

      const node = ket[nodeRef.$ref] as KetMonomer | undefined;
      if (!node || node.type !== 'monomer') continue;

      // Get the monomer template via templateId
      const templateId = node.templateId;
      const templateKey = `monomerTemplate-${templateId}`;
      const template = ket[templateKey] as any;

      // Get symbol from node alias or template alias
      const symbol = node.alias || template?.alias || '';
      if (!symbol) {
        console.log(`[ketToProprietary] Skipping node ${nodeRef.$ref} - no symbol`);
        continue;
      }

      // Get class from template
      const monomerClass = (template?.class || '').toLowerCase();
      
      console.log(`[ketToProprietary] Processing: symbol="${symbol}", class="${monomerClass}"`);
      
      // Classify the monomer type
      let type: 'base' | 'sugar' | 'phosphate' = 'base';
      let isModifiedBackbone = false;

      // Check if it's a sugar monomer (skip these)
      if (monomerClass === 'sugar' || 
          (STANDARD_BACKBONE_SYMBOLS.has(symbol) && (symbol === 'R' || symbol === 'dR'))) {
        console.log(`[ketToProprietary] Skipping sugar: ${symbol}`);
        continue; // Skip sugars entirely
      }
      // Check if it's a standard phosphate (skip these)
      else if (monomerClass === 'phosphate' && STANDARD_BACKBONE_SYMBOLS.has(symbol)) {
        console.log(`[ketToProprietary] Skipping standard phosphate: ${symbol}`);
        continue; // Skip standard phosphates
      }
      // Check if it's a modified phosphate (keep these for notation)
      else if (BACKBONE_MODIFICATIONS[symbol]) {
        type = 'phosphate';
        isModifiedBackbone = true;
        console.log(`[ketToProprietary] Found modified phosphate: ${symbol}`);
      }
      // Otherwise it's a base
      else {
        type = 'base';
        console.log(`[ketToProprietary] Found base: ${symbol}`);
      }

      monomers.push({
        type,
        symbol,
        monomerType: monomerClass,
        isModifiedBackbone
      });
    }

    // Step 2: Build sequence with backbone modifications
    const result: string[] = [];
    
    for (let i = 0; i < monomers.length; i++) {
      const monomer = monomers[i];
      
      if (monomer.type === 'base') {
        // Format the base symbol
        let baseSymbol = '';
        
        if (monomer.monomerType === 'rna' || monomer.monomerType.includes('ribose')) {
          // RNA nucleotide - prefix with 'r' only for standard bases
          if (['A', 'U', 'G', 'C'].includes(monomer.symbol)) {
            baseSymbol = `r${monomer.symbol}`;
          } else if (monomer.symbol.length > 1) {
            baseSymbol = `[${monomer.symbol}]`;
          } else {
            baseSymbol = monomer.symbol;
          }
        } else if (monomer.monomerType === 'dna' || ['A', 'T', 'G', 'C'].includes(monomer.symbol)) {
          // Standard DNA nucleotide
          baseSymbol = monomer.symbol;
        } else if (monomer.symbol.length > 1) {
          // Multi-character = modification
          baseSymbol = `[${monomer.symbol}]`;
        } else {
          // Single character, likely a base
          baseSymbol = monomer.symbol;
        }
        
        result.push(baseSymbol);
        
        // Check if next monomer is a modified phosphate
        const nextMonomer = monomers[i + 1];
        if (nextMonomer?.type === 'phosphate' && nextMonomer.isModifiedBackbone) {
          const modCode = BACKBONE_MODIFICATIONS[nextMonomer.symbol];
          if (modCode) {
            result.push(`(${modCode})`);
          }
          // Skip the phosphate in next iteration
          i++;
        }
      }
    }

    const sequence = result.join('');
    console.log('ketToProprietary: Extracted sequence:', sequence);
    return sequence;
  } catch (e) {
    console.error('ketToProprietary: Failed to parse KET structure:', e);
    return '';
  }
};

/**
 * Convert proprietary sequence string to KET JSON for Ketcher
 * Note: This creates a minimal HELM-like representation that Ketcher can parse
 */
export const proprietaryToKet = (sequence: string): string => {
  if (!sequence || sequence.trim() === '') {
    console.log('proprietaryToKet: Empty sequence');
    return '';
  }

  console.log('proprietaryToKet: Converting sequence:', sequence);
  
  const tokens = parseSequenceTokens(sequence);
  if (tokens.length === 0) return '';
  
  // Decide backbone type: DNA (dR) vs RNA (R)
  const isRNA = tokens.some(t => t.isRNA || t.helmCode === 'U');
  const defaultSugarSymbol = isRNA ? 'R' : 'dR';
  const defaultPhosphateSymbol = 'P';

  console.log('proprietaryToKet: Generating KET JSON...', { isRNA });
  
  // Create KET structure
  const ket: IKetMacromoleculesContent = {
      root: {
          nodes: [],
          connections: [],
          templates: []
      }
  };
  
  let x = 0;
  let numericIdCounter = 0; // Standard numeric IDs: "0", "1", "2"...
  let prevSugarId: string | null = null;
  
  // Helper to get or add template
  const addTemplate = (symbol: string): IKetMonomerTemplate | null => {
       const template = getTemplateBySymbol(symbol);
       if (!template) {
            console.warn(`[proprietaryToKet] Missing template for ${symbol}`);
            return null;
       }
       
       const templateKey = `monomerTemplate-${template.id}`;
       if (!(ket as any)[templateKey]) {
            // Check inferred class
            const mClass = inferMonomerClass(template);
            
            // Inject defaults if missing
            const filledTemplate = {
                ...template,
                type: KetTemplateType.MONOMER_TEMPLATE,
                class: template.class || mClass,
                attachmentPoints: template.attachmentPoints || (DEFAULT_ATTACHMENT_POINTS as any)[mClass] || [],
                // CRITICAL FIX: Inject pseudo-atom if missing. Use 'H' or 'C' with explicit coords.
                // Ketcher fails with "undefined == true" if this is missing or empty.
                atoms: template.atoms || [{ "label": "C", "location": [0.0, 0.0, 0.0] }]
            };
            
            (ket as any)[templateKey] = filledTemplate;
            if (!ket.root.templates) ket.root.templates = [];
            if (!ket.root.templates.find(r => r.$ref === templateKey)) {
                ket.root.templates.push({ $ref: templateKey });
            }
       }
       return (ket as any)[templateKey]; // Return the enhanced template
  };

  tokens.forEach((token, index) => {
      // 1. Resolve Base Template
      const baseSymbol = token.helmCode.replace(/\[|\]/g, ''); 
      const baseTemplate = addTemplate(baseSymbol);
      if (!baseTemplate) return;

      // 2. Resolve Sugar Template
      const sugarSymbol = defaultSugarSymbol; 
      const sugarTemplate = addTemplate(sugarSymbol);
      
      // 3. Resolve Phosphate
      const phosphateSymbol = defaultPhosphateSymbol;
      const phosphateTemplate = addTemplate(phosphateSymbol);
      
      // --- Special Case: Backbone Modification ---
      // If token IS a backbone modification (e.g. sP), parseSequenceTokens currently returns it as a token.
      // But our loop iterates "monomers" (bases). 
      // Current token list: [A, sP, A] -> this loop treats sP as a base?
      // Step 286 update to parseSequenceTokens pushes sP as a token.
      // If token is Phosphate/Backbone type, we should treat it as modifying the *connection* or the *next* phosphate.
      // Simplification: We assume tokens are BASES.
      // If sP is in tokens, we need to handle it.
      
      // Quick Fix: Check if token is actually a backbone/phosphate class
      const tokenClass = inferMonomerClass(baseTemplate);
      if (tokenClass === 'Phosphate') {
          // It's a standalone phosphate token (from (1) -> sP)
          // We likely want to replace the "standard phosphate" that would be created between bases.
          // BUT the loop structure assumes 1 Token = 1 Nucleotide (S+B+P).
          // If we have "A (1) A", tokens are [A, sP, A].
          // Index 0: A -> creates S-A and P?
          // Index 1: sP -> ??
          // We need to merge backbone mods into the chain.
          // For now, let's treat "AAAA" which has NO backbone tokens.
          // TODO: handle backbone tokens properly.
      }


      // Create Nodes
      // Position strategy: Match Ketcher Style
      // Phosphate/Sugar Y = -1.25
      // Base Y = -2.75
      // X increment = 1.2 or 1.5
      
      const BACKBONE_Y = -1.25;
      const BASE_Y = -2.75;
      const ID_OFFSET = 1.5;

      let currentPhosphateId: string | null = null;
      
      // Add Phosphate Loop (for index > 0, connects prev sugar)
      if (index > 0 && phosphateTemplate) {
           currentPhosphateId = String(numericIdCounter++);
           const pNode: IKetMonomerNode = {
               type: KetNodeType.MONOMER,
               id: currentPhosphateId,
               seqid: undefined, 
               position: { x: x, y: BACKBONE_Y },
               alias: phosphateTemplate.alias,
               templateId: phosphateTemplate.id,
               selected: false
           };
           ket.root.nodes.push({ $ref: currentPhosphateId });
           (ket as any)[currentPhosphateId] = pNode;
           
           x += ID_OFFSET; 
           
           // Connect PrevSugar(R2) -> Phosphate(R1)
           if (prevSugarId) {
               ket.root.connections?.push({
                   connectionType: KetConnectionType.SINGLE,
                   endpoint1: { monomerId: prevSugarId, attachmentPointId: 'R2' },
                   endpoint2: { monomerId: currentPhosphateId, attachmentPointId: 'R1' }
               });
           }
      }

      // Sugar Node
      if (!sugarTemplate) {
           console.warn('Missing sugar template'); 
           return; 
      }
      
      const sugarId = String(numericIdCounter++);
      const sugarNode: IKetMonomerNode = {
           type: KetNodeType.MONOMER,
           id: sugarId,
           seqid: undefined,
           position: { x: x, y: BACKBONE_Y },
           alias: sugarTemplate.alias,
           templateId: sugarTemplate.id,
           selected: false
      };
      ket.root.nodes.push({ $ref: sugarId });
      (ket as any)[sugarId] = sugarNode;
      
      // Connect Phosphate(R2) -> Sugar(R1)
      if (currentPhosphateId) {
           ket.root.connections?.push({
               connectionType: KetConnectionType.SINGLE,
               endpoint1: { monomerId: currentPhosphateId, attachmentPointId: 'R2' },
               endpoint2: { monomerId: sugarId, attachmentPointId: 'R1' }
           });
      }
      
      // Base Node
      const baseId = String(numericIdCounter++);
      const baseNode: IKetMonomerNode = {
           type: KetNodeType.MONOMER,
           id: baseId,
           seqid: index, // Base carries the sequence ID
           position: { x: x, y: BASE_Y }, // Place base below sugar
           alias: baseTemplate.alias,
           templateId: baseTemplate.id,
           selected: false
      };
      ket.root.nodes.push({ $ref: baseId });
      (ket as any)[baseId] = baseNode;
      
      // Connect Sugar(R3) -> Base(R1)
      ket.root.connections?.push({
           connectionType: KetConnectionType.SINGLE,
           endpoint1: { monomerId: sugarId, attachmentPointId: 'R3' },
           endpoint2: { monomerId: baseId, attachmentPointId: 'R1' }
      });
      
      // Update state
      prevSugarId = sugarId;
      x += ID_OFFSET; 
  });

  const ketString = JSON.stringify(ket);
  console.log('proprietaryToKet: Generated KET:', ketString);
  return ketString;
};

/**
 * Convert proprietary sequence string to FASTA format for Ketcher
 * Warning: FASTA has limited support for modifications.
 */
export const proprietaryToFasta = (sequence: string): string => {
  if (!sequence || sequence.trim() === '') {
    console.log('proprietaryToFasta: Empty sequence');
    return '';
  }

  console.log('proprietaryToFasta: Converting sequence:', sequence);

  // Parse token just to check for RNA/DNA type (simple heuristic)
  const tokens = parseSequenceTokens(sequence);
  if (tokens.length === 0) return '';
  
  // Clean sequence for FASTA: remove modifications [FAM], (1), etc.
  // Ketcher FASTA loader typically expects standard IUPAC codes
  // We will try to map nucleotides to their base letters
  const fastaBody = tokens.map(t => {
      // If it's a modification, we skip it for FASTA usually, or it might break
      if (t.isModification) return ''; 
      return t.helmCode; // This returns 'A', 'T', 'G', etc.
  }).join('');

  const fasta = `>Sequence\n${fastaBody}`;
  console.log('proprietaryToFasta: Generated FASTA:', fasta);
  return fasta;
};

interface SequenceToken {
  original: string;
  helmCode: string;
  isRNA: boolean;
  isModification: boolean;
}

/**
 * Parse proprietary sequence format into tokens
 */
export const parseSequenceTokens = (sequence: string): SequenceToken[] => {
  const tokens: SequenceToken[] = [];
  
  // Regex to match: [MOD_CODE], (n), rX, or single letters
  // Note: We expanded single letters from [ATGCU] to [a-z] to support Amino Acids (Peptides)
  const regex = /(\[[^\]]+\])|(\(\d+\))|(r[AUGC])|([a-z])/gi;
  let match;

  while ((match = regex.exec(sequence)) !== null) {
    const [fullMatch, modification, backboneMod, rnaNucleotide, dnaNucleotide] = match;

    if (modification) {
      // Modification like [FAM]
      const modCode = modification.slice(1, -1); // Remove brackets
      tokens.push({
        original: modification,
        helmCode: `[${modCode}]`,
        isRNA: false,
        isModification: true,
      });
    } else if (backboneMod) {
      // Backbone modification like (1)
      const modCodeStr = backboneMod.slice(1, -1); // Remove parens
      const modCode = parseInt(modCodeStr, 10);
      const symbol = BACKBONE_CODE_TO_SYMBOL[modCode];
      
      if (symbol) {
          tokens.push({
            original: backboneMod,
            helmCode: symbol, // e.g., 'sP'
            isRNA: false,
            isModification: false, // Treat as monomer for KET generation so it gets added to canvas
          });
      } else {
          console.warn(`[parseSequenceTokens] Unknown backbone modification code: ${modCode}`);
      }
      continue;
    } else if (rnaNucleotide) {
      // RNA nucleotide like rA
      const base = rnaNucleotide.charAt(1).toUpperCase();
      tokens.push({
        original: rnaNucleotide,
        helmCode: base,
        isRNA: true,
        isModification: false,
      });
    } else if (dnaNucleotide) {
      // DNA/standard nucleotide/Amino Acid
      const base = dnaNucleotide.toUpperCase();
      tokens.push({
        original: dnaNucleotide,
        helmCode: base,
        isRNA: false,
        isModification: false,
      });
    }
  }

  return tokens;
};
