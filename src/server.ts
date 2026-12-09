import Fastify from "fastify";
import cors from "@fastify/cors";
import type { OutgoingHttpHeaders } from "node:http";
import { z } from "zod";
import { beantwoord, beantwoordStream } from "./ask.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });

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

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "127.0.0.1" });
