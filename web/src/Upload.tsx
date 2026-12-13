import { useRef, useState, type ChangeEvent } from "react";
import { uploadDocument } from "./api";

const MAX_MB = 20;

export default function Upload({ onKlaar }: { onKlaar: () => void }) {
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function bijKeuze(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFout(null);
    setSucces(null);

    if (!/\.(txt|pdf)$/i.test(file.name)) {
      setFout("Alleen .txt en .pdf zijn toegestaan.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setFout(`Bestand is groter dan ${MAX_MB} MB.`);
      return;
    }

    setBezig(true);
    try {
      const r = await uploadDocument(file);
      setSucces(`${r.document_naam} verwerkt (${r.chunks} chunks).`);
      onKlaar();
    } catch (err) {
      setFout(
        err instanceof TypeError
          ? "Kan de server niet bereiken. Draait `npm run server`?"
          : (err as Error).message,
      );
    } finally {
      setBezig(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".txt,.pdf"
        onChange={bijKeuze}
        disabled={bezig}
      />
      {bezig && (
        <p className="stil">
          Bezig met verwerken... Dit kan bij een PDF een of enkele minuten
          duren.
        </p>
      )}
      {fout && <p className="fout">{fout}</p>}
      {succes && <p className="succes">{succes}</p>}
    </div>
  );
}
