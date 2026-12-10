import { pool } from "./db.js";
import { chunkTekst } from "./chunk.js";
import { embedDocumenten } from "./embed.js";
import type { Pagina } from "./lees.js";

export async function slaDocumentOp(documentNaam: string, paginas: Pagina[]) {
  // 1. Elke pagina apart in chunks knippen, zodat een chunk nooit over
  //    een paginagrens gaat en het paginanummer altijd klopt
  const stukken: { pagina: number | null; tekst: string }[] = [];
  for (const p of paginas) {
    for (const tekst of chunkTekst(p.tekst)) {
      stukken.push({ pagina: p.pagina, tekst });
    }
  }

  if (stukken.length === 0) throw new Error("GEEN_TEKST");

  // 2. Eerst alle embeddings maken (traag), pas daarna de database in
  const embeddings: number[][] = [];
  const BATCH = 8;
  for (let i = 0; i < stukken.length; i += BATCH) {
    const teksten = stukken.slice(i, i + BATCH).map((s) => s.tekst);
    embeddings.push(...(await embedDocumenten(teksten)));
  }

  // 3. Alles in één transactie opslaan
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM chunks WHERE document_naam = $1", [
      documentNaam,
    ]);
    for (const [i, s] of stukken.entries()) {
      await client.query(
        `INSERT INTO chunks (document_naam, pagina, chunk_index, tekst, embedding)
         VALUES ($1, $2, $3, $4, $5::vector)`,
        [documentNaam, s.pagina, i, s.tekst, JSON.stringify(embeddings[i])],
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return { chunks: stukken.length };
}
