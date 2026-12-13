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
