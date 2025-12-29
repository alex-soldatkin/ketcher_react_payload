export /**
 * Extract sequence from KET JSON content.
 * Filters out backbone symbols (R, P, dR, Rib, Pho) and returns only base/modification symbols.
 */
function extractSequenceFromKet(ketContent: string): string {
  try {
    const ket = JSON.parse(ketContent);
    if (!ket.root?.nodes) return '';

    const backboneSymbols = new Set(['R', 'P', 'dR', 'Rib', 'Pho']);
    const symbols: string[] = [];

    for (const node of ket.root.nodes) {
      if (node.type === 'monomer') {
        const symbol = node.monomerItem?.props?.symbol;
        if (symbol && !backboneSymbols.has(symbol)) {
          symbols.push(symbol);
        }
      }
    }

    return symbols.join('');
  } catch (e) {
    return '';
  }
}
