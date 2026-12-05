import ollama, { type Message } from "ollama";
import { z } from "zod";

const MODEL = "qwen2.5:7b";

// Zod valideert de argumenten die het model teruggeeft
const RekenArgs = z.object({
  operatie: z.enum(["optellen", "aftrekken", "vermenigvuldigen", "delen"]),
  a: z.coerce.number(),
  b: z.coerce.number(),
});

// De echte functie, door ons geschreven (geen eval!)
function rekenmachine(args: z.infer<typeof RekenArgs>): string {
  const { operatie, a, b } = args;
  switch (operatie) {
    case "optellen":
      return String(a + b);
    case "aftrekken":
      return String(a - b);
    case "vermenigvuldigen":
      return String(a * b);
    case "delen":
      return b === 0 ? "Fout: delen door nul" : String(a / b);
  }
}

// Beschrijving van de tool voor het model
const tools = [
  {
    type: "function",
    function: {
      name: "rekenmachine",
      description:
        "Voert een rekenkundige bewerking uit op twee getallen. Percentages moeten als decimaal worden doorgegeven: 21% is 0.21, 6% is 0.06.",
      parameters: {
        type: "object",
        required: ["operatie", "a", "b"],
        properties: {
          operatie: {
            type: "string",
            enum: ["optellen", "aftrekken", "vermenigvuldigen", "delen"],
          },
          a: { type: "number", description: "Eerste getal" },
          b: { type: "number", description: "Tweede getal" },
        },
      },
    },
  },
];

const vraag =
  process.argv[2] ??
  "Een contract heeft een waarde van 48250 euro. Hoeveel is 21% btw daarover?";

const messages: Message[] = [
  {
    role: "system",
    content:
      "Je bent een assistent. Gebruik de rekenmachine voor elke berekening en reken nooit zelf. Neem het resultaat van de rekenmachine letterlijk over in je antwoord. Antwoord in het Nederlands.",
  },
  { role: "user", content: vraag },
];

// Loop: het model mag meerdere keren een tool aanroepen
for (let i = 0; i < 5; i++) {
  const response = await ollama.chat({
    model: MODEL,
    messages,
    tools,
    stream: false,
  });

  messages.push(response.message);

  const calls = response.message.tool_calls;
  if (!calls || calls.length === 0) {
    console.log("\nAntwoord:", response.message.content);
    break;
  }

  for (const call of calls) {
    console.log("Tool call:", call.function.name, call.function.arguments);

    const parsed = RekenArgs.safeParse(call.function.arguments);
    const resultaat = parsed.success
      ? rekenmachine(parsed.data)
      : `Ongeldige argumenten: ${parsed.error.message}`;

    console.log("Resultaat:", resultaat);

    messages.push({
      role: "tool",
      tool_name: call.function.name,
      content: resultaat,
    });
  }
}
