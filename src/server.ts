import Fastify from "fastify";
import cors from "@fastify/cors";
import { z } from "zod";
import { beantwoord } from "./ask.js";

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

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "127.0.0.1" });
