# Legal RAG

Stel vragen over juridische documenten en krijg antwoorden **met bronvermelding**. Alles draait lokaal: documenten en vragen verlaten je machine niet.

![Demo](docs/demo.png)

## In het kort

|             |                                                                                  |
| ----------- | -------------------------------------------------------------------------------- |
| **Wat**     | Upload een PDF of txt, stel vragen, krijg een antwoord met klikbare bronpassages |
| **Waarom**  | Leren hoe RAG werkt: chunking, embeddings, vector search, prompts, streaming     |
| **Privacy** | Lokaal model (Ollama) en lokale database. Geen API-keys, geen cloud              |
| **Status**  | Werkende demo, geen productie. Zie [Beperkingen](#beperkingen)                   |

## Functies

- Upload van `.txt` en `.pdf` (PDF per pagina, dus bronnen tonen paginanummers)
- Zoeken op betekenis (cosine similarity), niet op trefwoorden
- Antwoord streamt woord voor woord (SSE)
- Bronnen zijn klikbaar en tonen de volledige passage
- Het model zegt dat het antwoord niet in de bronnen staat als dat zo is

![Geen antwoord in de bronnen](docs/geen-antwoord.png)

## Architectuur

```mermaid
flowchart LR
  subgraph Browser
    UI["React + Vite"]
  end
  subgraph API["Fastify API"]
    UP["POST /documents"]
    ASK["POST /ask/stream"]
  end
  DB[("Postgres + pgvector")]
  OL["Ollama<br/>nomic-embed-text<br/>qwen2.5:7b"]

  UI -->|bestand| UP
  UP -->|chunks embedden| OL
  UP -->|chunks + vectoren| DB

  UI -->|vraag| ASK
  ASK -->|vraag embedden| OL
  ASK -->|top-5 cosine| DB
  ASK -->|prompt + bronnen| OL
  ASK -->|SSE: bronnen, tokens| UI
```

**Upload:** bestand lezen, per pagina in chunks knippen (±600 tokens, met overlap), elke chunk embedden, opslaan in één transactie.

**Vraag:** vraag embedden, 5 dichtstbijzijnde chunks ophalen, die als genummerde bronnen in de prompt zetten, antwoord streamen met `[1]`-verwijzingen.

## Stack

| Onderdeel  | Keuze                                         |
| ---------- | --------------------------------------------- |
| Taal       | TypeScript, Node.js                           |
| API        | Fastify (+ CORS, multipart)                   |
| Frontend   | React, Vite                                   |
| Database   | Postgres + pgvector (Docker), HNSW-index      |
| Embeddings | `nomic-embed-text` via Ollama (768 dimensies) |
| Antwoorden | `qwen2.5:7b` via Ollama                       |
| Validatie  | Zod                                           |
| PDF        | unpdf                                         |

## Starten

**Vereist:** Node.js 20+, Docker Desktop, [Ollama](https://ollama.com/download). Getest op Windows met 16 GB RAM, zonder aparte videokaart.

```bash
git clone https://github.com/ErayKoksoy/legal-rag.git
cd legal-rag

# 1. Modellen (eenmalig, ±5 GB)
ollama pull qwen2.5:7b
ollama pull nomic-embed-text

# 2. Database
docker compose up -d

# 3. Dependencies
npm install
npm --prefix web install

# 4. API (terminal 1)
npm run server

# 5. Frontend (terminal 2)
npm --prefix web run dev
```

Open http://localhost:5173 en upload `data/avg.txt` (een deel van de AVG, publieke tekst van [EUR-Lex](https://eur-lex.europa.eu)).

Geen API-keys nodig. Zie `.env.example` voor optionele instellingen.

> Op een processor zonder videokaart duurt het eerste woord van een antwoord even, omdat het model eerst alle bronnen moet lezen. De interface laat zien in welke fase het zit.

## API

| Endpoint           | Doet                                                 |
| ------------------ | ---------------------------------------------------- |
| `GET /health`      | Status                                               |
| `GET /documents`   | Lijst met documenten, aantal chunks en pagina's      |
| `POST /documents`  | Upload `.txt` of `.pdf` (max 20 MB)                  |
| `POST /ask`        | Vraag, antwoord in één keer                          |
| `POST /ask/stream` | Vraag, antwoord als SSE: `bronnen`, `token`, `klaar` |

## Wat ik gemeten heb

| Test                                                           | Resultaat                                                      |
| -------------------------------------------------------------- | -------------------------------------------------------------- |
| Vraag waarvan het antwoord in de tekst staat (datalek, 72 uur) | Beste zoekscore 0,708. De juiste chunk stond op plaats 3 van 5 |
| Vraag zonder antwoord in de tekst (parkeerboete)               | Beste score 0,665: vector search geeft altijd een top-5        |
| Model op de parkeerboete-vraag                                 | Zegt dat het niet in de bronnen staat                          |
| Bronnummer vóór promptaanpassing                               | Model citeerde `[1]` terwijl de zin in `[3]` stond             |
| Bronnummer na promptaanpassing                                 | Citeert `[3]`, correct                                         |

Conclusie: een scoredrempel werkt niet (0,665 tegenover 0,708). De betrouwbaarheid komt uit de promptregel plus bronnen die de gebruiker zelf kan nalezen.

## Ontwerpkeuzes

| Keuze                                | Reden                                            |
| ------------------------------------ | ------------------------------------------------ |
| Lokaal model (Ollama)                | Documenten blijven op de machine, geen kosten    |
| Chunken per pagina                   | Paginanummer in de bron klopt altijd             |
| Embeddings eerst, dan één transactie | Een fout laat geen half document achter          |
| Eigen SSE-parser in de frontend      | `EventSource` ondersteunt alleen GET             |
| Bronnen vóór het antwoord sturen     | Gebruiker ziet meteen wat gevonden is            |
| `num_ctx: 8192`                      | Ollama kapt anders stil af bij vijf lange chunks |

## Beperkingen

- **Bronnummer kan fout zijn.** Het model kan het juiste antwoord geven met het verkeerde nummer. Daarom is de passage altijd in te zien.
- **Chunken op tekenaantal**, niet op structuur. Een artikel kan over twee chunks lopen.
- **Klein lokaal model** (7B): meer fouten in juridisch Nederlands dan een groot model. In een test verzon het een term.
- **Geen OCR**: gescande PDF's zonder tekstlaag worden geweigerd.
- **Geen authenticatie** en alleen gebonden aan `127.0.0.1`. Niet geschikt om zo online te zetten.
- **Geen geautomatiseerde tests.** Alles is handmatig getest.

## Volgende stappen

1. **Chunken per artikel** voor wetteksten
2. **Hybrid search** (betekenis + trefwoorden) voor exacte termen als "72 uur" of artikelnummers
3. **Controle op bronvermelding**: kijken of de zin echt in de genoemde chunk staat
4. **Claude API** als alternatief model (de modelaanroep zit op één plek)
5. **Agents / MCP**: het model zelf laten kiezen wanneer het zoekt
6. **Evaluatieset**: vaste vragen met verwacht antwoord voor automatische tests

## Projectstructuur

```
src/
  server.ts       API-routes
  ask.ts          retrieval + prompt + streaming
  search.ts       vector search
  chunk.ts        tekst in stukken knippen
  embed.ts        embeddings via Ollama
  lees.ts         txt/pdf lezen
  ingest-core.ts  opslaan in de database
  index.ts, structured.ts, tool.ts   oefeningen dag 1
web/              React-frontend
db/init.sql       tabel + index
data/avg.txt      testdata (publiek)
```

## Voorbeeld

### Vraag 1: het antwoord staat in het document

> _Binnen hoeveel tijd moet een datalek gemeld worden?_

Het antwoord verwijst naar bron `[3]`. Klik je erop, dan zie je de volledige passage uit artikel 33 en kun je zelf controleren of het klopt.

| Antwoord met bronverwijzing                          | Bronpassage geopend                          |
| ---------------------------------------------------- | -------------------------------------------- |
| ![Antwoord met bronverwijzing](/images/image-01.png) | ![Bronpassage geopend](/images/image-02.png) |

### Vraag 2: het antwoord staat niet in het document

> _Hoeveel bedraagt de boete voor een parkeerovertreding?_

Het model verzint niets en zegt dat het niet in de bronnen staat.

![Model zegt dat het antwoord niet in de bronnen staat](/images/image-03.png)

## Meer lezen

[LEARNINGS.md](LEARNINGS.md): wat goed ging, wat misging en wat ik leerde.
