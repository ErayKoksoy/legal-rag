import ollama from "ollama";

const MODEL = "qwen2.5:7b";

const vraag = process.argv[2] ?? "Zeg in één zin wat de AVG is.";

const stream = await ollama.chat({
  model: MODEL,
  messages: [{ role: "user", content: vraag }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.message.content);
}

console.log();
