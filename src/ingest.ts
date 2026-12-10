import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./db.js";
import { leesBestand } from "./lees.js";
import { slaDocumentOp } from "./ingest-core.js";

const bestand = process.argv[2];
if (!bestand) {
  console.error("Gebruik: npm run ingest -- data/avg.txt");
  process.exit(1);
}

const naam = path.basename(bestand);
const paginas = await leesBestand(naam, await readFile(bestand));
const { chunks } = await slaDocumentOp(naam, paginas);

console.log(`${naam}: ${chunks} chunks opgeslagen`);
await pool.end();
