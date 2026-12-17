# LEARNINGS

Wat goed ging, wat misging en wat ik leerde bij het bouwen van [Legal RAG](README.md).

## Top 6 lessen

| #   | Les                                                           | Waar ik het zag                                                  |
| --- | ------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Zod controleert de **vorm**, niet de **inhoud**               | Dag 1: geldig object, maar het model verzon "Freedamn clause"    |
| 2   | Een model kan een toolresultaat stilletjes aanpassen          | Dag 1: rekenmachine gaf 1.013.250, het antwoord noemde 10.132,50 |
| 3   | Vector search geeft **altijd** een top-5, ook zonder antwoord | Dag 2: 0,665 (geen antwoord) tegenover 0,708 (wel antwoord)      |
| 4   | Juist antwoord ≠ juiste bron                                  | Dag 3: citeerde `[1]`, de zin stond in `[3]`                     |
| 5   | Chunken op tekenaantal negeert de structuur van wetteksten    | Dag 2: chunk met "72 uur" stond op plaats 3                      |
| 6   | Op een CPU is streaming geen luxe                             | Dag 3 en 4: het eerste woord laat even op zich wachten           |

## Hoe ik gewerkt heb

| Ik                                                          | AI (Claude, via chat)                 |
| ----------------------------------------------------------- | ------------------------------------- |
| Koos het doel en de beperkingen (geen budget, alles lokaal) | Stelde een stap-voor-stap-plan voor   |
| Voerde elke stap uit en plakte de uitvoer terug             | Gaf code en uitleg per bestand        |
| Testte elk onderdeel zelf met eigen vragen                  | Wees op fouten in de uitvoer          |
| Vroeg om uitleg tot ik de code begreep                      | Paste het plan aan na mijn resultaten |

**Wat goed werkte:** kleine stappen, elke stap meteen testen, uitvoer terugplakken. Een fout werd zo binnen één stap gevonden.

**Wat niet werkte:** het oorspronkelijke plan ging uit van de betaalde Claude API. Dat paste niet bij mijn situatie, dus het is omgebouwd naar Ollama. Standaardinstellingen van nieuwe tools (TypeScript 7) weken af van de gegeven instructies en moesten worden aangepast.

**Wat ik meeneem:** AI-code is een startpunt. De waarde zit in het testen, het meten en het kunnen uitleggen waarom het zo werkt.

## Metingen

| Test                                            | Resultaat                          |
| ----------------------------------------------- | ---------------------------------- |
| Datalek-vraag, beste zoekscore                  | 0,708                              |
| Chunk met "72 uur" in de top-5                  | Ja, plaats 3                       |
| Parkeerboete-vraag (niet in tekst), beste score | 0,665                              |
| Model op de parkeerboete-vraag                  | "Staat niet in de bronnen"         |
| Bronnummer vóór promptaanpassing                | `[1]` (fout)                       |
| Bronnummer na promptaanpassing                  | `[3]` (correct)                    |
| `geciteerd`-vlag bij "[1] tot [5]"              | Markeerde bron 1 en 5 ten onrechte |

## Beslissingenlog

| Beslissing                      | Reden                                | Alternatief                |
| ------------------------------- | ------------------------------------ | -------------------------- |
| Ollama in plaats van Claude API | Geen budget, data blijft lokaal      | Claude API (volgende stap) |
| `nomic-embed-text`              | Lokaal, 768 dimensies                | Voyage AI, OpenAI          |
| pgvector met HNSW, cosine       | Past bij tekstembeddings, snel       | Aparte vectordatabase      |
| Fastify                         | Snel, goede TypeScript-ondersteuning | Express                    |
| Chunken per pagina              | Paginanummer klopt altijd            | Over pagina's heen chunken |
| Eigen SSE-parser                | `EventSource` kan alleen GET         | Antwoord zonder streaming  |
| Embedden vóór de transactie     | Geen half document bij een fout      | Per chunk opslaan          |

## Per dag

### Dag 1: LLM-basis

- **Gedaan:** repo, TypeScript, streaming CLI, structured output met Zod, tool call (rekenmachine).
- **Werkte:** `tsx` zonder buildstap. `z.toJSONSchema` naar Ollama gaf output in de juiste vorm.
- **Misging:**
  - `ollama` niet herkend omdat mijn terminal al open stond bij de installatie. Opgelost met VS Code opnieuw starten.
  - `tsconfig`: `"types": []` moest `["node"]` worden, anders kent TypeScript `process` niet.
  - Model verzon een term en paste een toolresultaat zelf aan.
- **Geleerd:**
  - Een tool call betekent: het model vraagt, mijn code voert uit en stuurt het resultaat terug.
  - Tooldescriptions moeten expliciet zijn over eenheden.
  - Je kunt een model niet blind laten overnemen wat een tool teruggeeft.

### Dag 2: Embeddings en pgvector

- **Gedaan:** Postgres + pgvector via Docker, chunking (±600 tokens met overlap), embeddings, zoeken op cosine similarity.
- **Werkte:** zoeken op betekenis vond artikel 33 op een vraag in eigen woorden.
- **Misging:** de chunk met het antwoord stond op plaats 3, niet 1. Artikel 33 liep over twee chunks.
- **Geleerd:**
  - `nomic-embed-text` heeft prefixen nodig (`search_document:` en `search_query:`).
  - Een vaste scoredrempel is onbetrouwbaar.
  - Chunken op structuur (artikel) past beter bij wetteksten.

### Dag 3: RAG-backend

- **Gedaan:** Fastify-server, `/ask`, `/ask/stream` (SSE), upload voor txt en PDF.
- **Werkte:** de promptregel "zeg dat het er niet in staat" gaf het juiste gedrag, ook met een 7B-model.
- **Misging:**
  - Juist antwoord met verkeerd bronnummer.
  - Een `ECONNREFUSED` bleek een gestopte Docker of Ollama.
  - De regex voor `geciteerd` begrijpt "[1] tot [5]" niet.
- **Geleerd:**
  - `num_ctx` verhogen, anders kapt Ollama stil af.
  - Een generator (`yield`) past goed bij streamen.
  - Bij een stop door de gebruiker moet het model ook stoppen (`AbortSignal`).
  - Embeddings vóór de transactie maken.

### Dag 4: React-frontend

- **Gedaan:** upload, documentenlijst, chat met streaming, klikbare bronnen.
- **Werkte:** per fase een eigen melding (zoeken, model leest, schrijft) maakt een trage CPU draaglijk.
- **Misging:** niets dat bleef hangen.
- **Geleerd:**
  - Zet geen `Content-Type` bij een `FormData`-upload, de browser vult de boundary zelf in.
  - Validatie in de browser is gemak, de echte controle staat op de server.
  - Een klikbare bron laat de gebruiker het bronnummer zelf controleren.

## Open vragen

- Hoe meet ik automatisch of een bronnummer klopt?
- Hoeveel beter wordt het met chunken per artikel, en met hybrid search?
- Hoe presteert een groot model (Claude) op dezelfde vragen?
