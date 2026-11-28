import { z } from "zod";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Services } from "../container.js";
import type { ScenarioId } from "../contracts/index.js";
import { SCENARIO_IDS } from "../demo/scenarios.js";
import { dateString, parse } from "./parse.js";
import { requirePrivacy, uid } from "./actor.js";

const runBody = z.object({
  input: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("text"), text: z.string().min(1) }),
    z.object({ kind: z.literal("image"), mediaType: z.enum(["image/jpeg", "image/png"]), base64: z.string().min(1), caption: z.string().optional() }),
    z.object({ kind: z.literal("pdf"), base64: z.string().min(1), caption: z.string().optional() }),
  ]),
  mode: z.enum(["live", "replay"]),
  scenarioId: z.enum(SCENARIO_IDS as [string, ...string[]]).optional(),
  faultInjection: z.enum(["MATH_DRIFT_FIRST_CALL"]).nullable().optional(),
  now: dateString.optional(),
}).refine((b) => b.mode !== "replay" || !!b.scenarioId, { message: "mode=replay exige scenarioId", path: ["scenarioId"] });

export const agentController = (s: Services) => ({
  scenarios: async () => s.runs.scenarios(),

  run: async (req: FastifyRequest, reply: FastifyReply) => {
    const body = parse(runBody, req.body);
    requirePrivacy(req);
    const res = await s.runs.execute({ ...body, userId: uid(req), scenarioId: body.scenarioId as ScenarioId | undefined });
    return reply.send(res);
  },
});
