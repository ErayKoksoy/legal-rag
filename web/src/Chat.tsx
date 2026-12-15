import { useEffect, useRef, useState, type FormEvent } from "react";
import { stelVraag, type Bron } from "./api";

type Bericht = {
  id: number;
  vraag: string;
  antwoord: string;
  bronnen: Bron[];
  status: "zoeken" | "schrijven" | "klaar" | "fout";
  fout?: string;
};

export default function Chat({
  heeftDocumenten,
}: {
  heeftDocumenten: boolean;
}) {
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [invoer, setInvoer] = useState("");
  const [bezig, setBezig] = useState(false);

  const volgendeId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);
  const eindeRef = useRef<HTMLDivElement>(null);

  // Scroll mee naar beneden als er tekst bijkomt
  useEffect(() => {
    eindeRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [berichten]);

  // Stop een lopende vraag als het component verdwijnt
  useEffect(() => () => abortRef.current?.abort(), []);

  function wijzig(id: number, aanpassing: (b: Bericht) => Bericht) {
    setBerichten((lijst) =>
      lijst.map((b) => (b.id === id ? aanpassing(b) : b)),
    );
  }

  async function verstuur(e: FormEvent) {
    e.preventDefault();
    const vraag = invoer.trim();
    if (vraag.length < 3 || bezig) return;

    const id = volgendeId.current++;
    setBerichten((lijst) => [
      ...lijst,
      { id, vraag, antwoord: "", bronnen: [], status: "zoeken" },
    ]);
    setInvoer("");
    setBezig(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await stelVraag(
        vraag,
        {
          onBronnen: (bronnen) =>
            wijzig(id, (b) => ({ ...b, bronnen, status: "schrijven" })),
          onToken: (tekst) =>
            wijzig(id, (b) => ({ ...b, antwoord: b.antwoord + tekst })),
          onKlaar: (antwoord, bronnen) =>
            wijzig(id, (b) => ({ ...b, antwoord, bronnen, status: "klaar" })),
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        wijzig(id, (b) => ({ ...b, status: "klaar" }));
      } else {
        wijzig(id, (b) => ({
          ...b,
          status: "fout",
          fout:
            err instanceof TypeError
              ? "Kan de server niet bereiken. Draait `npm run server`?"
              : (err as Error).message,
        }));
      }
    } finally {
      setBezig(false);
    }
  }

  return (
    <section className="kaart">
      <h2>Vraag stellen</h2>

      {!heeftDocumenten && (
        <p className="stil">Upload eerst een document om vragen te stellen.</p>
      )}

      <div className="berichten">
        {berichten.map((b) => (
          <div key={b.id} className="bericht">
            <p className="vraag">{b.vraag}</p>

            {b.status === "zoeken" && (
              <p className="stil">Zoeken in je documenten...</p>
            )}
            {b.status === "schrijven" && b.antwoord === "" && (
              <p className="stil">
                Model leest {b.bronnen.length} bronnen, het eerste woord kan
                even duren...
              </p>
            )}

            {b.antwoord && <p className="antwoord">{b.antwoord}</p>}
            {b.status === "fout" && <p className="fout">{b.fout}</p>}

            {b.status === "klaar" && b.bronnen.length > 0 && (
              <p className="stil">
                Bronnen:{" "}
                {b.bronnen
                  .filter((x) => x.geciteerd)
                  .map((x) => `[${x.nummer}] ${x.document_naam}`)
                  .join(", ") || "geen geciteerd"}
              </p>
            )}
          </div>
        ))}
        <div ref={eindeRef} />
      </div>

      <form onSubmit={verstuur} className="invoer">
        <input
          value={invoer}
          onChange={(e) => setInvoer(e.target.value)}
          placeholder="Stel een vraag over je documenten..."
          maxLength={1000}
          disabled={!heeftDocumenten}
        />
        {bezig ? (
          <button type="button" onClick={() => abortRef.current?.abort()}>
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!heeftDocumenten || invoer.trim().length < 3}
          >
            Verstuur
          </button>
        )}
      </form>
    </section>
  );
}
