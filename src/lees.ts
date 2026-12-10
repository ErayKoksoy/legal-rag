import path from "node:path";
import { extractText, getDocumentProxy } from "unpdf";

export type Pagina = { pagina: number | null; tekst: string };

export async function leesBestand(
  naam: string,
  data: Buffer,
): Promise<Pagina[]> {
  const ext = path.extname(naam).toLowerCase();

  if (ext === ".txt") {
    return [{ pagina: null, tekst: data.toString("utf-8") }];
  }

  if (ext === ".pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(data));
    const { text } = await extractText(pdf, { mergePages: false });
    return text.map((tekst, i) => ({ pagina: i + 1, tekst }));
  }

  throw new Error("ONBEKEND_TYPE");
}
