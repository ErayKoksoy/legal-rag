import Fastify from "fastify";
import cors from "@fastify/cors";
import type { OutgoingHttpHeaders } from "node:http";
import { z } from "zod";
import { beantwoord, beantwoordStream } from "./ask.js";
import path from "node:path";
import multipart from "@fastify/multipart";
import { pool } from "./db.js";
import { leesBestand } from "./lees.js";
import { slaDocumentOp } from "./ingest-core.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(multipart, {
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
});

app.get("/health", async () => ({ ok: true }));

const AskBody = z.object({
  vraag: z.string().trim().min(3).max(1000),
});

app.post("/ask", async (req, reply) => {
  const parsed = AskBody.safeParse(req.body);
  if (!parsed.success) {
    return reply
      .code(400)
      .send({ fout: "Geef een vraag van 3 tot 1000 tekens." });
  }
  return beantwoord(parsed.data.vraag);
});

app.post("/ask/stream", async (req, reply) => {
  const parsed = AskBody.safeParse(req.body);
  if (!parsed.success) {
    return reply
      .code(400)
      .send({ fout: "Geef een vraag van 3 tot 1000 tekens." });
  }

  // We nemen de verbinding zelf over en sturen er stukjes doorheen
  reply.hijack();
  const headers: OutgoingHttpHeaders = {
    ...(reply.getHeaders() as OutgoingHttpHeaders), // bewaart de CORS-headers
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  };
  reply.raw.writeHead(200, headers);

  const controller = new AbortController();
  reply.raw.on("close", () => controller.abort());

  const stuur = (event: string, data: unknown) =>
    reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    for await (const ev of beantwoordStream(
      parsed.data.vraag,
      controller.signal,
    )) {
      stuur(ev.type, ev);
    }
  } catch (err) {
    if (!controller.signal.aborted) {
      req.log.error(err);
      stuur("fout", { bericht: "Er ging iets mis bij het beantwoorden." });
    }
  } finally {
    reply.raw.end();
  }
});

app.get("/documents", async () => {
  const { rows } = await pool.query(
    `SELECT document_naam, COUNT(*)::int AS chunks, MAX(pagina) AS paginas
     FROM chunks
     GROUP BY document_naam
     ORDER BY document_naam`,
  );
  return rows;
});

app.post("/documents", async (req, reply) => {
  const file = await req.file();
  if (!file) {
    return reply.code(400).send({ fout: "Geen bestand ontvangen." });
  }

  // path.basename verwijdert mappen uit de naam (bv. "../../iets.txt")
  const naam = path.basename(file.filename);

  let data: Buffer;
  try {
    data = await file.toBuffer();
  } catch {
    return reply
      .code(413)
      .send({ fout: "Bestand is te groot (maximaal 20 MB)." });
  }

  let paginas;
  try {
    paginas = await leesBestand(naam, data);
  } catch (err) {
    if (err instanceof Error && err.message === "ONBEKEND_TYPE") {
      return reply
        .code(415)
        .send({ fout: "Alleen .txt en .pdf zijn toegestaan." });
    }
    req.log.error(err);
    return reply
      .code(422)
      .send({ fout: "Het bestand kon niet gelezen worden." });
  }

  try {
    const { chunks } = await slaDocumentOp(naam, paginas);
    return reply.code(201).send({ document_naam: naam, chunks });
  } catch (err) {
    if (err instanceof Error && err.message === "GEEN_TEKST") {
      return reply.code(422).send({
        fout: "Geen tekst gevonden. Is dit een gescande PDF?",
      });
    }
    throw err;
  }
});

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "127.0.0.1" });
