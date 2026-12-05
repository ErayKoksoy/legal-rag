import ollama from "ollama";
import { z } from "zod";

const MODEL = "qwen2.5:7b";

// Het schema: dit is de vorm die we terug willen
const Analyse = z.object({
  onderwerp: z.string(),
  samenvatting: z.string(),
  risico: z.enum(["laag", "middel", "hoog"]),
  aandachtspunten: z.array(z.string()),
});

const clausule = `
De leverancier is niet aansprakelijk voor enige schade, direct of indirect,
voortvloeiend uit het gebruik van de dienst. De klant vrijwaart de leverancier
voor alle claims van derden. Deze overeenkomst wordt stilzwijgend verlengd
met telkens één jaar, tenzij opgezegd wordt met een termijn van zes maanden.
`;

const response = await ollama.chat({
  model: MODEL,
  messages: [
    {
      role: "system",
      content:
        "Je analyseert contractclausules. Antwoord in het Nederlands en uitsluitend in het gevraagde JSON-formaat.",
    },
    { role: "user", content: `Analyseer deze clausule:\n${clausule}` },
  ],
  format: z.toJSONSchema(Analyse),
  stream: false,
  options: { temperature: 0 },
});

// Controle: parse de JSON en valideer met Zod
const resultaat = Analyse.parse(JSON.parse(response.message.content));

console.log(resultaat);
console.log("\nRisico:", resultaat.risico);
console.log("Aantal aandachtspunten:", resultaat.aandachtspunten.length);
