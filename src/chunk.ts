// Ruwe schatting: 1 token is ongeveer 4 tekens.
// 2400 tekens is ongeveer 600 tokens, overlap 400 tekens is ongeveer 100 tokens.
const MAX_TEKENS = 2400;
const OVERLAP_TEKENS = 400;

export function chunkTekst(tekst: string): string[] {
  const alineas = tekst
    .split(/\n\s*\n/)
    .map((a) => a.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let huidig = "";

  for (const alinea of alineas) {
    if (huidig && huidig.length + alinea.length > MAX_TEKENS) {
      chunks.push(huidig);
      // begin de volgende chunk met het einde van de vorige (overlap)
      huidig = huidig.slice(-OVERLAP_TEKENS);
    }
    huidig = huidig ? `${huidig}\n\n${alinea}` : alinea;

    // een extreem lange alinea in stukken knippen
    while (huidig.length > MAX_TEKENS * 1.5) {
      chunks.push(huidig.slice(0, MAX_TEKENS));
      huidig = huidig.slice(MAX_TEKENS - OVERLAP_TEKENS);
    }
  }

  if (huidig.trim()) chunks.push(huidig);
  return chunks;
}
