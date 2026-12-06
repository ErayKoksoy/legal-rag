import ollama from "ollama";

const EMBED_MODEL = "nomic-embed-text";

// nomic-embed-text verwacht een prefix: documenten en vragen verschillen
export async function embedDocumenten(teksten: string[]): Promise<number[][]> {
  const res = await ollama.embed({
    model: EMBED_MODEL,
    input: teksten.map((t) => `search_document: ${t}`),
  });
  return res.embeddings;
}

export async function embedVraag(vraag: string): Promise<number[]> {
  const res = await ollama.embed({
    model: EMBED_MODEL,
    input: `search_query: ${vraag}`,
  });
  return res.embeddings[0]!;
}
