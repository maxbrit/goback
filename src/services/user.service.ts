import { GraphQLError } from "graphql";
import type { Context } from "../graphql/context.js";
import { authenticatedOrThrow, fieldsToUpdateOrThrow } from "./utils.js";
import type { InputMaybe } from "../graphql/generated/resolvers-types.js";
import type { Prisma } from "@prisma/client";

/**
 * Ensure the user is not attempting to subscribe or unsubscribe
 * from their own publication.
 */
async function notMyPublicationOrThrow(context: Context, handle: string) {
  const userId = authenticatedOrThrow(context);
  const publication = await context.prisma.publication.findUniqueOrThrow({
    where: { handle },
    select: { authorId: true, id: true },
  });
  if (userId === publication.authorId) {
    throw new GraphQLError(
      "Cannot subscribe or unsubscribe to your own publication",
      {
        extensions: {
          http: { status: 400 },
          code: "BAD_USER_INPUT",
        },
      }
    );
  }
  return publication;
}

/**
 * Update a user's profile information.
 */
export async function updateUser(
  context: Context,
  username: InputMaybe<string> | undefined,
  bio: InputMaybe<string> | undefined,
  avatarUrl: InputMaybe<string> | undefined
) {
  const userId = authenticatedOrThrow(context);
  const user = await context.prisma.user.findUniqueOrThrow({
    where: {
      id: userId,
    },
  });

  const data: Prisma.UserUpdateInput = {};

  if (
    username !== null &&
    username !== undefined &&
    username.trim().length > 0 &&
    username.trim() !== user.username
  ) {
    data.username = username.trim();
  }
  if (bio !== undefined) {
    data.bio = bio !== null ? bio.trim() : bio;
  }
  if (avatarUrl !== undefined) {
    data.avatarUrl = avatarUrl !== null ? avatarUrl.trim() : avatarUrl;
  }

  // Ensure at least one field is being updated
  fieldsToUpdateOrThrow(data);

  return context.prisma.user.update({
    where: { id: userId },
    data,
  });
}

/**
 * Subscribe the authenticated user to a publication.
 */
export async function subscribe(context: Context, handle: string) {
  const userId = authenticatedOrThrow(context);
  const publication = await notMyPublicationOrThrow(context, handle);

  const existingSubscription = await context.prisma.userSubscription.findUnique(
    {
      where: {
        userId_publicationId: {
          userId,
          publicationId: publication.id,
        },
      },
    }
  );

  if (existingSubscription) {
    throw new GraphQLError("You are already subscribed to this publication.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });
  }

  const userSubscription = await context.prisma.userSubscription.create({
    data: {
      user: {
        connect: {
          id: userId,
        },
      },
      publication: {
        connect: {
          id: publication.id,
        },
      },
    },
    include: {
      publication: true,
    },
  });

  return userSubscription.publication;
}

/**
 * Unsubscribe the authenticated user from a publication.
 */
export async function unsubscribe(context: Context, handle: string) {
  const userId = authenticatedOrThrow(context);
  const publication = await notMyPublicationOrThrow(context, handle);

  const subscription = await context.prisma.userSubscription.findUnique({
    where: {
      userId_publicationId: {
        userId,
        publicationId: publication.id,
      },
    },
  });
  if (!subscription) {
    throw new GraphQLError("You are not subscribed to this publication.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });
  }
  const deletedSubscription = await context.prisma.userSubscription.delete({
    where: { id: subscription.id },
    include: {
      publication: true,
    },
  });

  return deletedSubscription.publication;
}

/**
 * Delete self user.
 */
export async function deleteUser(
  context: Context,
  userId: string
) {
  authenticatedOrThrow(context);
  if (!context.userId || context.userId !== userId) {
    throw new GraphQLError("You are not authorized to delete this user.", {
      extensions: {
        http: { status: 403 },
        code: "FORBIDDEN"
      }
    });
  }
  return context.prisma.user.delete({
    where: { id: userId }
  });
}