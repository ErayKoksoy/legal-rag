import ollama, { type Message } from "ollama";
import { zoek, type Resultaat } from "./search.js";

const MODEL = "qwen2.5:7b";

const SYSTEEM_PROMPT = `Je bent een assistent voor juridische documenten.
Antwoord uitsluitend op basis van de bronnen hieronder.
Staat het antwoord er niet in, zeg dan duidelijk dat het niet in de bronnen staat. Verzin niets en gebruik geen eigen kennis.
Verwijs bij elke bewering naar de bron met het nummer tussen vierkante haken, bijvoorbeeld [1].
Noem alleen het nummer van de bron waarin die informatie letterlijk staat.
Antwoord in het Nederlands.`;

async function bereid(vraag: string) {
  const chunks = await zoek(vraag, 5);

  const context = chunks
    .map(
      (c, i) =>
        `[${i + 1}] (${c.document_naam}, chunk ${c.chunk_index})\n${c.tekst}`,
    )
    .join("\n\n---\n\n");

  const messages: Message[] = [
    { role: "system", content: SYSTEEM_PROMPT },
    { role: "user", content: `Bronnen:\n\n${context}\n\nVraag: ${vraag}` },
  ];

  return { chunks, messages };
}

function maakBronnen(chunks: Resultaat[], antwoord: string) {
  const geciteerd = new Set(
    [...antwoord.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
  );

  return chunks.map((c, i) => ({
    nummer: i + 1,
    document_naam: c.document_naam,
    pagina: c.pagina,
    chunk_index: c.chunk_index,
    score: Number(c.score.toFixed(3)),
    geciteerd: geciteerd.has(i + 1),
    tekst: c.tekst,
  }));
}

const OPTIES = { temperature: 0, num_ctx: 8192 };

// Zonder streaming (blijft beschikbaar via POST /ask)
export async function beantwoord(vraag: string) {
  const { chunks, messages } = await bereid(vraag);

  const response = await ollama.chat({
    model: MODEL,
    messages,
    stream: false,
    options: OPTIES,
  });

  const antwoord = response.message.content;
  return { antwoord, bronnen: maakBronnen(chunks, antwoord) };
}

// Met streaming: levert events één voor één op
export type StreamEvent =
  | { type: "bronnen"; bronnen: ReturnType<typeof maakBronnen> }
  | { type: "token"; tekst: string }
  | {
      type: "klaar";
      antwoord: string;
      bronnen: ReturnType<typeof maakBronnen>;
    };

export async function* beantwoordStream(
  vraag: string,
  signal?: AbortSignal,
): AsyncGenerator<StreamEvent> {
  const { chunks, messages } = await bereid(vraag);

  // Bronnen zijn al bekend voordat het model begint
  yield { type: "bronnen", bronnen: maakBronnen(chunks, "") };

  const stream = await ollama.chat({
    model: MODEL,
    messages,
    stream: true,
    options: OPTIES,
  });

  // Sluit de gebruiker de verbinding, dan stoppen we het model
  signal?.addEventListener("abort", () => stream.abort());

  let antwoord = "";
  for await (const deel of stream) {
    antwoord += deel.message.content;
    yield { type: "token", tekst: deel.message.content };
  }

  yield { type: "klaar", antwoord, bronnen: maakBronnen(chunks, antwoord) };
}
