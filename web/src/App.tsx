import { useEffect, useState } from "react";
import { haalDocumenten, type DocumentInfo } from "./api";

export default function App() {
  const [documenten, setDocumenten] = useState<DocumentInfo[]>([]);
  const [laden, setLaden] = useState(true);
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    haalDocumenten()
      .then(setDocumenten)
      .catch(() =>
        setFout("Kan de server niet bereiken. Draait `npm run server`?"),
      )
      .finally(() => setLaden(false));
  }, []);

  return (
    <main>
      <h1>Legal RAG</h1>

      <section className="kaart">
        <h2>Documenten</h2>
        {laden && <p className="stil">Laden...</p>}
        {fout && <p className="fout">{fout}</p>}
        {!laden && !fout && documenten.length === 0 && (
          <p className="stil">Nog geen documenten.</p>
        )}
        <ul>
          {documenten.map((d) => (
            <li key={d.document_naam}>
              {d.document_naam} ({d.chunks} chunks
              {d.paginas ? `, ${d.paginas} pagina's` : ""})
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
