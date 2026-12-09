const vraag =
  process.argv[2] ?? "Binnen hoeveel tijd moet een datalek gemeld worden?";

const res = await fetch("http://localhost:3000/ask/stream", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ vraag }),
});

if (!res.ok || !res.body) {
  console.error("Fout:", res.status, await res.text());
  process.exit(1);
}

const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = "";

console.log(`Vraag: ${vraag}\n`);

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });

  // Een event eindigt met een lege regel
  let einde: number;
  while ((einde = buffer.indexOf("\n\n")) !== -1) {
    const blok = buffer.slice(0, einde);
    buffer = buffer.slice(einde + 2);

    const naam = blok.match(/^event: (.*)$/m)?.[1];
    const json = blok.match(/^data: (.*)$/m)?.[1];
    if (!naam || !json) continue;
    const data = JSON.parse(json);

    if (naam === "bronnen") {
      console.log(
        `[${data.bronnen.length} bronnen gevonden, model schrijft...]\n`,
      );
    } else if (naam === "token") {
      process.stdout.write(data.tekst);
    } else if (naam === "klaar") {
      const gebruikt = data.bronnen
        .filter((b: { geciteerd: boolean }) => b.geciteerd)
        .map((b: { nummer: number }) => b.nummer);
      console.log(`\n\nGeciteerde bronnen: ${gebruikt.join(", ") || "geen"}`);
    } else if (naam === "fout") {
      console.error("\nFout van server:", data.bericht);
    }
  }
}
