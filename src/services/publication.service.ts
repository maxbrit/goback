import type { Prisma } from "@prisma/client";
import type { Context } from "../graphql/context.js";
import { generateEmptyConnector } from "../graphql/utils.js";
import type { InputMaybe } from "../graphql/generated/resolvers-types.js";
import { GraphQLError } from "graphql";
import { authenticatedOrThrow, fieldsToUpdateOrThrow } from "./utils.js";

/**
 * Ensures the authenticated user is the author of a given publication.
 * Throws a GraphQLError with 403 status if not authorized.
 */
export async function authorizedOrThrow(
  context: Context,
  publicationId: string,
  errorMessage?: string
) {
  const userId = authenticatedOrThrow(context);
  const publication = await context.prisma.publication.findUniqueOrThrow({
    where: { id: publicationId },
    include: { author: true },
  });
  if (publication.authorId !== userId) {
    throw new GraphQLError(
      errorMessage || "You are not the author of this publication.",
      {
        extensions: {
          http: { status: 403 },
          code: "FORBIDDEN",
        },
      }
    );
  }
  return publication;
}

/**
 * Retrieves paginated publications with optional filtering by author.
 */
export async function getPublications(
  context: Context,
  endCursor: InputMaybe<string> | undefined,
  authorId: InputMaybe<string> | undefined,
  limit: number
) {
  const where: Prisma.PublicationWhereInput = {
    ...(authorId ? { authorId } : {}),
  };
  const take = limit + 1;
  const items = await context.prisma.publication.findMany({
    where,
    take,
    skip: endCursor ? 1 : 0,
    ...(endCursor ? { cursor: { id: endCursor } } : {}),
    orderBy: { createdAt: "desc" },
  });
  if (items.length < 1) {
    return { publications: [], ...generateEmptyConnector(!!endCursor) };
  }
  const totalCount = await context.prisma.publication.count({ where });
  const hasNextPage = items.length > limit;
  const publications = hasNextPage ? items.slice(0, limit) : items;
  const edges = publications.map((p) => ({ node: p, cursor: p.id }));
  return {
    publications,
    pageInfo: {
      hasNextPage,
      hasPreviousPage: !!endCursor,
      startCursor: edges.at(0)?.cursor ?? null,
      endCursor: edges.at(-1)?.cursor ?? null,
    },
    totalCount,
    edges,
  };
}

/**
 * Creates a new publication for the authenticated user.
 */
export async function createPublication(
  context: Context,
  title: string,
  handle: string,
  description: string
) {
  const { prisma } = context;

  const userId = authenticatedOrThrow(context);

  const existingHandle = await prisma.publication.findFirst({
    where: { handle: handle.trim() },
  });
  if (existingHandle)
    throw new GraphQLError("A publication already exists with this handle.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });
  const existingTitle = await prisma.publication.findFirst({
    where: { title: title.trim(), authorId: userId },
  });
  if (existingTitle)
    throw new GraphQLError("You already have a publication with this title.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });

  return prisma.publication.create({
    data: {
      title: title.trim(),
      handle: handle.trim(),
      authorId: userId,
      description: description.trim(),
    },
    include: {
      author: true,
    },
  });
}

/**
 * Updates an existing publication's title or description.
 */
export async function updatePublication(
  context: Context,
  publicationId: string,
  title: InputMaybe<string> | undefined,
  description: InputMaybe<string> | undefined
) {
  await authorizedOrThrow(context, publicationId);
  const data: Prisma.PublicationUpdateInput = {};
  if (title !== undefined && title !== null) {
    if (title.trim().length === 0) {
      throw new GraphQLError("Title cannot be empty", {
        extensions: { code: "BAD_USER_INPUT", http: { status: 400 } },
      });
    }
    data.title = title.trim();
  }
  if (description !== undefined && description !== null) {
    data.description = description.trim();
  }

  // Ensure at least one field is being updated
  fieldsToUpdateOrThrow(data);

  return context.prisma.publication.update({
    where: { id: publicationId },
    data,
  });
}

/**
 * Deletes a publication if the authenticated user is its author.
 */
export async function deletePublication(
  context: Context,
  publicationId: string
) {
  await authorizedOrThrow(context, publicationId);

  return context.prisma.publication.delete({
    where: { id: publicationId },
    include: { author: true },
  });
}
