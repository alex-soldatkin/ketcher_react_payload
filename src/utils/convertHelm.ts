import { parseSequenceTokens } from './convertSequence';
import { getMonomersCache } from '../lib/monomersCache';

/**
 * Convert proprietary sequence string to HELM format
 * 
 * Proprietary: ATG(1)C[Fam]
 * HELM: DNA1{R(A)P.R(T)P.R(G)P...}$$V2.0
 */
export const proprietaryToHelm = (sequence: string): string => {
  if (!sequence || sequence.trim() === '') {
    console.log('proprietaryToHelm: Empty sequence');
    return '';
  }

  console.log('proprietaryToHelm: Converting sequence:', sequence);
  
  const tokens = parseSequenceTokens(sequence);
  if (tokens.length === 0) return '';
  
  // Get cache for dynamic lookup
  const monomersCache = getMonomersCache();
  
  // 1. Check for Pure Peptide (Heuristic)
  const uniquePeptideChars = new Set(['D', 'E', 'F', 'H', 'I', 'K', 'L', 'M', 'N', 'P', 'Q', 'S', 'V', 'W', 'Y']);
  const isPurePeptide = tokens.every(t => 
      !t.isModification && 
      t.helmCode.length === 1 && 
      (uniquePeptideChars.has(t.helmCode) || /[A-Z]/.test(t.helmCode)) 
  ) && !tokens.some(t => t.isRNA || t.helmCode === 'U');
  // Note: Simple heuristic. If it looks like amino acids and NO explicit RNA/DNA features (U, rX), assume peptide.

  if (isPurePeptide) {
      // Simple Peptide: PEPTIDE1{A.A.A}
      const parts = tokens.map(t => t.helmCode);
      const helm = `PEPTIDE1{${parts.join('.')}}$$V2.0`;
      console.log('proprietaryToHelm: Pure Peptide:', helm);
      return helm;
  }

  // 2. DNA / RNA Handling
  // User Requirement: ALWAYS use RNA1 prefix.
  // If DNA (no r prefix), use [dR] sugar. If RNA, use R.
  
  const isRNA = tokens.some(t => t.isRNA || t.helmCode === 'U');
  const sugarCode = isRNA ? 'R' : '[dR]'; // User wanted [dR] for DNA
  const phosphateCode = 'P';

  // 3. Split Logic (Main Chain + Terminal Modification)
  // Check if the LAST token is a modification (like [1Nal])
  // AND it's not a backbone mod (sP).
  
  let mainTokens = [...tokens];
  let peptideToken: typeof tokens[0] | null = null;
  
  const lastToken = tokens[tokens.length - 1];
  const isBackboneMod = (id: string) => ['sP', 'msP'].includes(id);

  if (lastToken.isModification && !isBackboneMod(lastToken.helmCode)) {
      // It's a candidate for splitting (e.g. 1Nal)
      // Check if it's meant to be a backbone mod? The parser usually handles (1) -> sP.
      // So [1Nal] is likely a terminal modifier.
      peptideToken = lastToken;
      mainTokens.pop(); // Remove from main chain
  }
  
  // 4. Construct Main Chain & Count Monomers
  const polymerParts: string[] = [];
  let monomerCount = 0;
  let lastSugarId = -1;

  // Common Aliases to map user input -> Ketcher Library ID
  const COMMON_ALIASES: Record<string, string> = {
      'FAM': '3FAM', // Default to 3' FAM if unspecified
      'Fam': '3FAM',
      'Bio': 'BiotinTEG', // Common biotin
      'Biotin': 'BiotinTEG',
      'BHQ-1': 'BHQ-1', // Usually matches
      'BHQ-2': 'BHQ-2',
      'Cy3': 'Cy3',
      'Cy5': 'Cy5'
  };

  const resolveMonomerId = (rawCode: string) => {
      // 1. Check alias map
      let searchCode = COMMON_ALIASES[rawCode] || rawCode;
      
      // 2. Lookup in Cache
      if (monomersCache) {
          const cached = monomersCache.find(m => 
              m.code === searchCode || 
              m.name === searchCode ||
              m.code === rawCode // Retry raw
          );
          if (cached) return cached.code || searchCode;
      }
      return searchCode;
  };

  for (let i = 0; i < mainTokens.length; i++) {
      const token = mainTokens[i];
      let baseId = '';
      
      // Resolve ID
      if (token.isModification) {
          const rawCode = token.helmCode.replace(/\[|\]/g, ''); 
          baseId = resolveMonomerId(rawCode);
      } else {
          baseId = token.helmCode;
      }
      
      // Handle Backbone Modification (Linker replacement)
      if (isBackboneMod(baseId)) {
          if (polymerParts.length > 0) {
              const lastPart = polymerParts[polymerParts.length - 1];
              if (lastPart.endsWith(phosphateCode)) {
                  polymerParts[polymerParts.length - 1] = lastPart.slice(0, -1) + baseId;
                  // Monomer count doesn't change: P (1 atom) -> sP (1 atom)
              }
          }
          continue; 
      }
      
      // Add Monomer Unit: Sugar(Base)Phosphate
      // IDs: Sugar (count+1), Base (count+2), Phosphate (count+3)
      lastSugarId = monomerCount + 1;
      
      polymerParts.push(`${sugarCode}(${baseId})${phosphateCode}`);
      monomerCount += 3; // Sugar + Base + Phosphate
  }
  
  // Join parts
  let polymerString = polymerParts.join('.');
  
  // Remove trailing phosphate if standard
  if (polymerString.endsWith(phosphateCode)) {
      polymerString = polymerString.slice(0, -phosphateCode.length);
      monomerCount -= 1; // Removed P
  }
  
  const mainHelm = `RNA1{${polymerString}}`;
  
  // 5. Construct Final HELM with Split
  let finalHelm = '';
  
  if (peptideToken) {
     // PEPTIDE1{[Mod]}
     // Resolve ID
     let modId = peptideToken.helmCode;
     if (peptideToken.isModification) {
          const raw = modId.replace(/\[|\]/g, '');
          // Keep brackets for peptide chain? Not usually. PEPTIDE1{[1Nal]}
          // If pure peptide A.A.A -> no brackets.
          // If mod [1Nal] -> [1Nal].
          modId = `[${raw}]`; // Ensure brackets for custom chem
     }
     
     const peptideHelm = `PEPTIDE1{${modId}}`;
     
     // Connection: RNA1 sugar -> Peptide
     // R2 of Sugar -> R1 of Peptide
     // Connection format: $SourcePolymer,TargetPolymer,SourceMonID:R2-TargetMonID:R1
     // Target Monomer ID in Peptide is usually 1 (since it's a single unit).
     const connection = `$RNA1,PEPTIDE1,${lastSugarId}:R2-1:R1`;
     
     finalHelm = `${mainHelm}|${peptideHelm}${connection}$$$V2.0`;
     
  } else {
     finalHelm = `${mainHelm}$$$$V2.0`;
  }
  
  console.log('proprietaryToHelm: Generated HELM:', finalHelm);
  return finalHelm;
};
