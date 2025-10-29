import { GraphQLError } from "graphql";
import type { Context } from "../graphql/context.js";
import type { InputMaybe } from "../graphql/generated/resolvers-types.js";
import { authenticatedOrThrow, fieldsToUpdateOrThrow } from "./utils.js";
import type { IssueStatus, Prisma } from "@prisma/client";

/**
 * Ensures the authenticated user is the author of the specified issue.
 * Throws a GraphQLError (403) if not authorized.
 */
export async function authorizedOrThrow(
  context: Context,
  issueId: string,
  errorMessage?: string
) {
  const userId = authenticatedOrThrow(context);
  const issue = await context.prisma.issue.findUniqueOrThrow({
    where: { id: issueId },
  });
  if (userId !== issue.authorId) {
    throw new GraphQLError(
      errorMessage || "You are not the author of this issue.",
      {
        extensions: {
          http: { status: 403 },
          code: "FORBIDDEN",
        },
      }
    );
  }
  return issue;
}

/**
 * Creates a new issue for a publication owned by the authenticated user.
 */
export async function createIssue(
  context: Context,
  publicationId: string,
  title: string,
  description: InputMaybe<string> | undefined,
  status: InputMaybe<IssueStatus> | undefined
) {
  if (!title.trim()) {
    throw new GraphQLError("Title is required.", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }

  const userId = authenticatedOrThrow(context);
  const publication = await context.prisma.publication.findUniqueOrThrow({
    where: { id: publicationId },
  });
  if (publication.authorId !== userId) {
    throw new GraphQLError(
      "You are not authorized to create an issue for this publication.",
      {
        extensions: {
          http: { status: 403 },
          code: "FORBIDDEN",
        },
      }
    );
  }
  return context.prisma.issue.create({
    data: {
      title: title.trim(),
      description: description?.trim() || null,
      publicationId,
      authorId: userId,
      ...(status ? { status } : {})
    },
  });
}

/**
 * Updates an issue's title or description if the user is the author.
 */
export async function updateIssue(
  context: Context,
  id: string,
  title: InputMaybe<string> | undefined,
  description: InputMaybe<string> | undefined
) {
  await authorizedOrThrow(
    context,
    id,
    "You are not authorized to make changes to this issue"
  );

  if (title !== null && title !== undefined && !title.trim()) {
    throw new GraphQLError("Title cannot be empty", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }

  const data: Prisma.IssueUpdateInput = {};
  if (title !== null && title !== undefined) {
    data.title = title.trim();
  }
  if (description !== null && description !== undefined) {
    data.description = description.trim() || null; // Allow clearing description
  }

  // Ensure at least one field is being updated
  fieldsToUpdateOrThrow(data);

  return context.prisma.issue.update({
    where: { id },
    data,
  });
}

/**
 * Publishes an issue if the user is the author.
 * Throws an error if already published.
 */
export async function publishIssue(context: Context, id: string) {
  const issue = await authorizedOrThrow(
    context,
    id,
    "You are not authorized to publish this issue."
  );

  if (issue.status === "PUBLISHED") {
    throw new GraphQLError("Issue is already published.", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }

  return context.prisma.issue.update({
    where: { id },
    data: { status: "PUBLISHED" },
  });
}

/**
 * Deletes an issue if the authenticated user is its author.
 * Related records (e.g., posts) are automatically removed
 * via cascading foreign-key constraints in the Prisma schema.
 */
export async function deleteIssue(context: Context, id: string) {
  await authorizedOrThrow(
    context,
    id,
    "You are not authorized to delete this issue."
  );

  return context.prisma.issue.delete({
    where: { id },
  });
}