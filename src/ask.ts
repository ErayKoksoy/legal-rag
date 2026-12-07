import ollama from "ollama";
import { zoek } from "./search.js";

const MODEL = "qwen2.5:7b";

const SYSTEEM_PROMPT = `Je bent een assistent voor juridische documenten.
Antwoord uitsluitend op basis van de bronnen hieronder.
Staat het antwoord er niet in, zeg dan duidelijk dat het niet in de bronnen staat. Verzin niets en gebruik geen eigen kennis.
Verwijs bij elke bewering naar de bron met het nummer tussen vierkante haken, bijvoorbeeld [1].
Antwoord in het Nederlands.`;

export async function beantwoord(vraag: string) {
  const chunks = await zoek(vraag, 5);

  const context = chunks
    .map(
      (c, i) =>
        `[${i + 1}] (${c.document_naam}, chunk ${c.chunk_index})\n${c.tekst}`,
    )
    .join("\n\n---\n\n");

  const response = await ollama.chat({
    model: MODEL,
    messages: [
      { role: "system", content: SYSTEEM_PROMPT },
      { role: "user", content: `Bronnen:\n\n${context}\n\nVraag: ${vraag}` },
    ],
    stream: false,
    options: { temperature: 0, num_ctx: 8192 },
  });

  const antwoord = response.message.content;

  // Welke bronnen noemt het model echt? Zoek [1], [2], ... in het antwoord
  const geciteerd = new Set(
    [...antwoord.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
  );

  const bronnen = chunks.map((c, i) => ({
    nummer: i + 1,
    document_naam: c.document_naam,
    pagina: c.pagina,
    chunk_index: c.chunk_index,
    score: Number(c.score.toFixed(3)),
    geciteerd: geciteerd.has(i + 1),
    tekst: c.tekst,
  }));

  return { antwoord, bronnen };
}
