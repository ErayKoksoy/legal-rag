# LEARNINGS

Wat ik tijdens dit project deed, wat goed en slecht werkte, en wat ik leerde.

## Aanpak

- Gebouwd met AI-begeleiding (Claude) stap voor stap, in VS Code op Windows.
- Stack: TypeScript, Node, Zod, Ollama (lokaal model).
- Testdata: alleen publieke of zelfbedachte teksten, nooit echte vertrouwelijke documenten.

## Dag 1: LLM-basis

### Gedaan

- Repo opgezet met Git, TypeScript, `tsx` en npm, en gepusht naar GitHub.
- Streaming CLI (`src/index.ts`): antwoord verschijnt woord voor woord in de terminal.
- Structured output met Zod (`src/structured.ts`): een contractclausule analyseren naar een vast JSON-formaat.
- Tool call (`src/tool.ts`): een rekenmachine-tool die het model zelf kan aanroepen.

### Keuze: lokaal model in plaats van Claude API

De Anthropic API werkt met betaald prepaid tegoed. Ik wilde geen geld uitgeven, dus ik gebruik Ollama met `qwen2.5:7b` op mijn eigen pc (16 GB RAM, zonder aparte videokaart).

- Voordeel: gratis, en documentdata verlaat mijn machine niet. Dat past bij een security-gerichte juridische context.
- Nadeel: trager en minder nauwkeurig dan een groot model.
- De LLM-concepten (streaming, structured output, tool calls) zijn hetzelfde. Wisselen naar de Claude API is later een kleine aanpassing.

### Wat goed werkte

- `tsx` draait TypeScript direct, zonder buildstap, dus de feedbackloop is kort.
- Streaming met `for await` was met een paar regels klaar.
- Een Zod-schema omzetten naar JSON-schema (`z.toJSONSchema`) en doorgeven aan Ollama gaf output in de juiste vorm.
- Zod als controle achteraf (`.parse`) geeft zekerheid dat mijn code met geldig getypeerde data werkt.

### Wat misging of tegenviel

- **`ollama` niet herkend na installatie.** Mijn VS Code-terminal stond al open vóór de installatie en kende het nieuwe commando niet. Oplossing: VS Code helemaal afsluiten en opnieuw openen.
- **`package.json` en `tsconfig.json`** hadden nieuwe standaardwaarden (TypeScript 7). `"types": []` moest naar `["node"]`, anders worden Node-types niet herkend. `"type": "module"` was nodig voor `import`-syntax.
- **Het model verzon een term.** Bij de clausule-analyse schreef het "Freedamn clause", een woord dat niet bestaat. Het laatste aandachtspunt was ook algemeen advies, geen aandachtspunt over de clausule.
- **Tool call met verkeerde invoer.** Voor een btw-berekening gaf het model `21` door in plaats van `0.21`. De tool rekende correct met die invoer (1.013.250). Het eindantwoord noemde toch 10.132,50 euro. Het model had het toolresultaat dus zelf aangepast, terwijl mijn system-prompt zei dat het nooit zelf mag rekenen.

### Wat ik leerde

- **Zod controleert de vorm, niet de inhoud.** Een geldig object kan inhoudelijk fout zijn. Daarom is RAG met bronvermelding zinvol: de gebruiker kan nagaan waar een antwoord vandaan komt.
- **Een tool call garandeert niet dat het model de juiste argumenten kiest.** Tooldescriptions moeten expliciet zijn over eenheden en formaten.
- **Een model kan een toolresultaat negeren of stilletjes aanpassen**, ook als de instructies dat verbieden. Je kunt het niet blind vertrouwen om een resultaat letterlijk over te nemen.
- **Het model voert zelf niets uit.** Het vraagt om een tool, mijn code voert die uit en stuurt het resultaat terug. Dat is hetzelfde patroon als bij agents en MCP.
- Een klein lokaal model maakt meer fouten in juridisch Nederlands dan een groot model, en gedraagt zich niet bij elke run hetzelfde.
- Een API-key hoort alleen in `.env`, en `.env` hoort in `.gitignore`.

## Volgende stappen

- Dag 2: Docker Compose met Postgres + pgvector, chunking en zoeken op cosine similarity met `nomic-embed-text`.

## Dag 2: Embeddings en pgvector

### Gedaan

- Postgres met pgvector via Docker Compose, tabel `chunks` met HNSW-index.
- Chunking (~600 tokens met overlap), embeddings lokaal met `nomic-embed-text` via Ollama.
- Ingest-script en zoekfunctie (top-5 op cosine similarity).

### Geleerd

- Zoeken op betekenis vond artikel 33 (datalekmelding) op een vraag in eigen woorden.
- Vector search geeft altijd een top-5 terug, ook als het antwoord er niet in staat. Een vraag over parkeerboetes scoorde 0,665, een echte treffer 0,708. Een vaste scoredrempel is daarom onbetrouwbaar.
- Daarom is de prompt-regel "zeg dat het er niet in staat" nodig, naast bronvermelding.
- `nomic-embed-text` heeft prefixen nodig (`search_document:` en `search_query:`).
- Zoeken op betekenis kan hybrid search (met trefwoorden) nodig hebben voor exacte termen zoals artikelnummers.

## Dag 3: RAG-backend (in uitvoering)

- `/ask` werkt: retrieval, prompt met genummerde bronnen en antwoord met bronnen.
- Datalek-vraag: inhoud correct (72 uur, uitzondering bij laag risico), maar het model citeerde [1] terwijl de zin in bron [3] stond. Juist antwoord, verkeerd bronnummer.
- Les: een model kan een goed antwoord geven met een onjuiste bronvermelding. De vlag "geciteerd" controleert alleen of een nummer genoemd wordt, niet of het klopt. Gebruikers moeten de volledige passage kunnen inzien.

- Streaming via SSE: events `bronnen`, `token` en `klaar`. Bronnen worden getoond voordat het model begint, zodat de gebruiker niet naar een leeg scherm kijkt (een antwoord op CPU duurt tientallen seconden).
- Prompt aangescherpt ("noem alleen het nummer van de bron waarin de informatie letterlijk staat"): het model citeert nu de juiste bron [3] voor de 72 uur-vraag.
- Vraag zonder antwoord in de documenten (parkeerboete): het model zegt correct dat het niet in de bronnen staat.

- Upload-endpoint (txt en PDF): PDF's worden per pagina gelezen en per pagina gechunkt, zodat het paginanummer exact klopt. Nadeel: een alinea over een paginagrens wordt gesplitst.
- Embeddings worden eerst gemaakt en pas daarna in één transactie opgeslagen, zodat een fout geen half document achterlaat.
- Upload-endpoint heeft limieten (20 MB, 1 bestand) en geeft duidelijke statuscodes. Er is nog geen authenticatie, dus alleen geschikt voor lokaal gebruik.

## Dag 4: React-frontend

- Vite + React + TypeScript. Streaming via `fetch` en een eigen SSE-parser, omdat `EventSource` alleen GET ondersteunt.
- Bronnen zijn klikbaar: `[3]` in het antwoord wordt een knop die de volledige passage toont. Zo kan de gebruiker zelf controleren of het bronnummer klopt, wat nodig is omdat het model soms een verkeerd nummer noemt.
- Loading-states per fase (zoeken, model leest bronnen, schrijven) omdat het eerste woord op een CPU tientallen seconden kan duren.
- Stop-knop breekt de fetch af en de server stopt daarna het model.
- Validatie in de browser (type, grootte) is alleen voor het gemak. De echte controle staat op de server.
