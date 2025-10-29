import type { ExpressContextFunctionArgument } from "@as-integrations/express5";
import { PrismaClient } from "@prisma/client";
import { authenticateUser } from "../auth/jwt.js";
import { prisma } from "../lib/prisma.js";
import { createLoaders } from "../lib/loaders.js";

export type Context = {
  prisma: PrismaClient;
  userId: string | null;
  requestId: string;
  loaders: ReturnType<typeof createLoaders>;
};

export async function createContext({
  req,
}: ExpressContextFunctionArgument): Promise<Context> {
  const token = req.headers.authorization || "";

  const userId = authenticateUser(token); // optional helper
  return {
    prisma,
    userId,
    requestId: crypto.randomUUID(),
    loaders: createLoaders(prisma),
  };
}
