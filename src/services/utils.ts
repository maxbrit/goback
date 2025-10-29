import { GraphQLError } from "graphql";
import type { Context } from "../graphql/context.js";

export function authenticatedOrThrow(context: Context) {
  const { userId } = context;
  if (!userId) {
    throw new GraphQLError("You are not authenticated", {
      extensions: {
        http: { status: 401 },
        code: "UNAUTHENTICATED",
      },
    });
  }
  return userId;
}

export function fieldsToUpdateOrThrow(data: Record<string, unknown>) {
  if (Object.keys(data).length === 0) {
    throw new GraphQLError("No fields to update", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }
}