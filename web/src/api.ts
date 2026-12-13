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
