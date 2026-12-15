import { useEffect, useState } from "react";
import { haalDocumenten, type DocumentInfo } from "./api";
import Upload from "./Upload";
import Chat from "./Chat";

export default function App() {
  const [documenten, setDocumenten] = useState<DocumentInfo[]>([]);
  const [laden, setLaden] = useState(true);
  const [fout, setFout] = useState<string | null>(null);
  const [versie, setVersie] = useState(0);

  useEffect(() => {
    let actueel = true;

    haalDocumenten()
      .then((lijst) => {
        if (!actueel) return;
        setDocumenten(lijst);
        setFout(null);
      })
      .catch(() => {
        if (!actueel) return;
        setFout("Kan de server niet bereiken. Draait `npm run server`?");
      })
      .finally(() => {
        if (actueel) setLaden(false);
      });

    return () => {
      actueel = false;
    };
  }, [versie]);

  return (
    <main>
      <h1>Legal RAG</h1>

      <section className="kaart">
        <h2>Documenten</h2>
        <Upload onKlaar={() => setVersie((v) => v + 1)} />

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
      <Chat heeftDocumenten={documenten.length > 0} />
    </main>
  );
}
