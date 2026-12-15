export const API_URL = "http://localhost:3000";

export type DocumentInfo = {
  document_naam: string;
  chunks: number;
  paginas: number | null;
};

export async function haalDocumenten(): Promise<DocumentInfo[]> {
  const res = await fetch(`${API_URL}/documents`);
  if (!res.ok) throw new Error("Documenten ophalen mislukt");
  return res.json();
}

export type UploadResultaat = { document_naam: string; chunks: number };

export async function uploadDocument(file: File): Promise<UploadResultaat> {
  const form = new FormData();
  form.append("bestand", file);

  const res = await fetch(`${API_URL}/documents`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.fout ?? "Upload mislukt");
  }
  return res.json();
}

export type Bron = {
  nummer: number;
  document_naam: string;
  pagina: number | null;
  chunk_index: number;
  score: number;
  geciteerd: boolean;
  tekst: string;
};

type Handlers = {
  onBronnen: (bronnen: Bron[]) => void;
  onToken: (tekst: string) => void;
  onKlaar: (antwoord: string, bronnen: Bron[]) => void;
};

export async function stelVraag(
  vraag: string,
  handlers: Handlers,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(`${API_URL}/ask/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vraag }),
    signal,
  });

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.fout ?? "Vraag stellen mislukt");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let einde: number;
    while ((einde = buffer.indexOf("\n\n")) !== -1) {
      const blok = buffer.slice(0, einde);
      buffer = buffer.slice(einde + 2);

      const naam = blok.match(/^event: (.*)$/m)?.[1];
      const json = blok.match(/^data: (.*)$/m)?.[1];
      if (!naam || !json) continue;
      const data = JSON.parse(json);

      if (naam === "bronnen") handlers.onBronnen(data.bronnen);
      else if (naam === "token") handlers.onToken(data.tekst);
      else if (naam === "klaar") handlers.onKlaar(data.antwoord, data.bronnen);
      else if (naam === "fout") throw new Error(data.bericht);
    }
  }
}
