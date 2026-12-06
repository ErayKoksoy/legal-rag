import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./db.js";
import { chunkTekst } from "./chunk.js";
import { embedDocumenten } from "./embed.js";

const bestand = process.argv[2];
if (!bestand) {
  console.error("Gebruik: npm run ingest -- data/avg.txt");
  process.exit(1);
}

const documentNaam = path.basename(bestand);
const tekst = await readFile(bestand, "utf-8");
const chunks = chunkTekst(tekst);
console.log(`${documentNaam}: ${chunks.length} chunks`);

// opnieuw inlezen? Eerst de oude chunks van dit document weg
await pool.query("DELETE FROM chunks WHERE document_naam = $1", [documentNaam]);

const BATCH = 8;
for (let i = 0; i < chunks.length; i += BATCH) {
  const batch = chunks.slice(i, i + BATCH);
  const embeddings = await embedDocumenten(batch);

  for (let j = 0; j < batch.length; j++) {
    await pool.query(
      `INSERT INTO chunks (document_naam, pagina, chunk_index, tekst, embedding)
       VALUES ($1, $2, $3, $4, $5::vector)`,
      [documentNaam, null, i + j, batch[j], JSON.stringify(embeddings[j])],
    );
  }
  console.log(
    `  ${Math.min(i + BATCH, chunks.length)}/${chunks.length} opgeslagen`,
  );
}

await pool.end();
console.log("Klaar.");
