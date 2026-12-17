import { useState, type ReactNode } from "react";
import type { Bron } from "./api";

type Props = { antwoord: string; bronnen: Bron[]; klaar: boolean };

function plaats(b: Bron) {
  return b.pagina ? `pagina ${b.pagina}` : `fragment ${b.chunk_index}`;
}

function BronItem(props: { bron: Bron; open: boolean; onToggle: () => void }) {
  const { bron, open, onToggle } = props;
  return (
    <div className={open ? "bron bron-open" : "bron"}>
      <button
        type="button"
        className="bron-kop"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span>
          [{bron.nummer}] {bron.document_naam} · {plaats(bron)}
        </span>
        <span className="stil">score {bron.score}</span>
      </button>
      {open && <blockquote className="passage">{bron.tekst}</blockquote>}
    </div>
  );
}

export default function Antwoord({ antwoord, bronnen, klaar }: Props) {
  const [open, setOpen] = useState<number | null>(null);

  const toggle = (nummer: number) =>
    setOpen((huidig) => (huidig === nummer ? null : nummer));

  // Welke nummers staan er echt in de tekst?
  const genoemd = new Set(
    [...antwoord.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])),
  );
  const geciteerd = bronnen.filter((b) => genoemd.has(b.nummer));
  const overig = bronnen.filter((b) => !genoemd.has(b.nummer));

  // Zet [3] in de tekst om in een knop (pas als het antwoord af is)
  function tekstMetKnoppen(): ReactNode[] {
    return antwoord.split(/(\[\d+\])/g).map((deel, i) => {
      const nummer = Number(deel.match(/^\[(\d+)\]$/)?.[1]);
      if (
        klaar &&
        nummer &&
        genoemd.has(nummer) &&
        bronnen.some((b) => b.nummer === nummer)
      ) {
        return (
          <button
            key={i}
            type="button"
            className="verwijzing"
            onClick={() => toggle(nummer)}
          >
            {deel}
          </button>
        );
      }
      return <span key={i}>{deel}</span>;
    });
  }

  return (
    <div>
      <p className="antwoord">{tekstMetKnoppen()}</p>

      {klaar && bronnen.length > 0 && (
        <div className="bronnen">
          {geciteerd.length > 0 ? (
            <>
              <p className="stil">Bronnen waarnaar het antwoord verwijst:</p>
              {geciteerd.map((b) => (
                <BronItem
                  key={b.nummer}
                  bron={b}
                  open={open === b.nummer}
                  onToggle={() => toggle(b.nummer)}
                />
              ))}
            </>
          ) : (
            <p className="stil">Het antwoord verwijst naar geen enkele bron.</p>
          )}

          {overig.length > 0 && (
            <details>
              <summary className="stil">
                Andere gevonden passages ({overig.length})
              </summary>
              {overig.map((b) => (
                <BronItem
                  key={b.nummer}
                  bron={b}
                  open={open === b.nummer}
                  onToggle={() => toggle(b.nummer)}
                />
              ))}
            </details>
          )}

          <p className="stil kleintje">
            Controleer de passage zelf: het model kan een verkeerd bronnummer
            noemen.
          </p>
        </div>
      )}
    </div>
  );
}
