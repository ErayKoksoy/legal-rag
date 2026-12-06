import { pool } from "./db.js";
import { embedVraag } from "./embed.js";

export type Resultaat = {
  id: number;
  document_naam: string;
  pagina: number | null;
  chunk_index: number;
  tekst: string;
  score: number;
};

export async function zoek(vraag: string, aantal = 5): Promise<Resultaat[]> {
  const vector = await embedVraag(vraag);

  // <=> is de cosine-afstand van pgvector (0 = identiek, 2 = tegenovergesteld)
  // 1 - afstand geeft een gelijkenisscore: hoger = beter
  const { rows } = await pool.query(
    `SELECT id, document_naam, pagina, chunk_index, tekst,
            1 - (embedding <=> $1::vector) AS score
     FROM chunks
     ORDER BY embedding <=> $1::vector
     LIMIT $2`,
    [JSON.stringify(vector), aantal],
  );

  return rows;
}

// Alleen uitvoeren als je dit bestand rechtstreeks start (niet bij import)
if (
  import.meta.url ===
    new URL(`file://${process.argv[1]?.replace(/\\/g, "/")}`).href ||
  process.argv[1]?.endsWith("search.ts")
) {
  const vraag = process.argv[2];
  if (!vraag) {
    console.error('Gebruik: npm run search -- "jouw vraag"');
    process.exit(1);
  }

  const resultaten = await zoek(vraag);
  console.log(`\nVraag: ${vraag}\n`);
  for (const [i, r] of resultaten.entries()) {
    console.log(
      `${i + 1}. score ${r.score.toFixed(3)} | ${r.document_naam} | chunk ${
        r.chunk_index
      }`,
    );
    console.log(`   ${r.tekst.replace(/\s+/g, " ").slice(0, 160)}...\n`);
  }
  await pool.end();
}
