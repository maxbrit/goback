import type { PostStatus, Prisma } from "@prisma/client";
import type { Context } from "../graphql/context.js";
import { GraphQLError } from "graphql";
import { generateEmptyConnector } from "../graphql/utils.js";
import type { InputMaybe } from "../graphql/generated/resolvers-types.js";
import { authenticatedOrThrow, fieldsToUpdateOrThrow } from "./utils.js";
import * as IssueService from "./issue.service.js";
import * as PublicationService from "./publication.service.js";

/**
 * Ensures the authenticated user is the author of a given post.
 * Throws a GraphQLError (403) if unauthorized.
 */
async function authorizedOrThrow(context: Context, postId: string) {
  const userId = authenticatedOrThrow(context);
  const post = await context.prisma.post.findUniqueOrThrow({
    where: { id: postId },
  });
  if (post.authorId !== userId) {
    throw new GraphQLError("You are not the author of this post.", {
      extensions: {
        http: { status: 403 },
        code: "FORBIDDEN",
      },
    });
  }
  return userId;
}

/**
 * Retrieves a post by ID.
 * If the post is a draft, only the author can view it.
 */
export async function getPost(context: Context, id: string) {
  const post = await context.prisma.post.findUnique({ where: { id } });
  if (post?.status === "DRAFT" && post.authorId !== context.userId) {
    throw new GraphQLError("You are not the author of this draft post.", {
      extensions: {
        http: { status: 403 },
        code: "FORBIDDEN",
      },
    });
  }
  return post;
}

/**
 * Retrieves paginated posts with optional filters for author, publication, issue, and status.
 * Enforces access control for draft posts.
 */
export async function getPosts(
  context: Context,
  endCursor: InputMaybe<string> | undefined,
  authorId: InputMaybe<string> | undefined,
  status: InputMaybe<PostStatus> | undefined,
  issueId: InputMaybe<string> | undefined,
  publicationId: InputMaybe<string> | undefined,
  limit: number
) {
  const { userId } = context;
  const where: Prisma.PostWhereInput = {
    ...(issueId ? { issueId } : {}),
    ...(publicationId ? { publicationId } : {}),
  };
  if (authorId) {
    where.authorId = authorId;
    const isViewingOwnPosts = userId === authorId;
    if (status === "DRAFT" && !isViewingOwnPosts) {
      throw new GraphQLError(
        "You don't have permission to view these draft posts.",
        {
          extensions: {
            http: { status: 403 },
            code: "FORBIDDEN",
          },
        }
      );
    }
    if (status) {
      where.status = status;
    } else if (!isViewingOwnPosts) {
      where.status = { not: "DRAFT" };
    }
  } else {
    if (status === "DRAFT") {
      if (!userId) {
        throw new GraphQLError(
          "You don't have permission to view these draft posts.",
          {
            extensions: {
              http: { status: 403 },
              code: "FORBIDDEN",
            },
          }
        );
      }
      where.status = status;
      where.authorId = userId;
    } else if (status) {
      where.status = status;
    } else if (!userId) {
      where.status = { not: "DRAFT" };
    } else {
      where.OR = [{ status: { not: "DRAFT" } }, { authorId: userId }];
    }
  }
  const take = limit + 1;
  const items = await context.prisma.post.findMany({
    where,
    take,
    skip: endCursor ? 1 : 0,
    ...(endCursor ? { cursor: { id: endCursor } } : {}),
    orderBy: { createdAt: "desc" },
  });
  if (items.length === 0) {
    return { posts: [], ...generateEmptyConnector(!!endCursor) };
  }
  const totalCount = await context.prisma.post.count({ where });
  const hasNextPage = items.length > limit;
  const posts = hasNextPage ? items.slice(0, limit) : items;
  const edges = posts.map((p) => ({ node: p, cursor: p.id }));
  return {
    posts,
    pageInfo: {
      startCursor: edges.at(0)?.cursor ?? null,
      endCursor: edges.at(-1)?.cursor ?? null,
      hasNextPage,
      hasPreviousPage: !!endCursor,
    },
    totalCount,
    edges,
  };
}

/**
 * Creates a new post for a publication the authenticated user owns.
 */
export async function createPost(
  context: Context,
  publicationId: string,
  issueId: InputMaybe<string> | undefined,
  title: string,
  slug: string,
  body: string,
  coverImageUrl: InputMaybe<string> | undefined,
  status: InputMaybe<PostStatus> | undefined
) {
  const userId = authenticatedOrThrow(context);
  const publication = await context.prisma.publication.findUnique({
    where: { id: publicationId },
    select: { authorId: true },
  });
  if (userId !== publication?.authorId) {
    throw new GraphQLError(
      "You are not authorized to add a post to this publication.",
      {
        extensions: {
          http: { status: 403 },
          code: "FORBIDDEN",
        },
      }
    );
  }
  const existingTitle = await context.prisma.post.count({
    where: { title, publicationId, authorId: userId },
  });
  if (existingTitle > 0) {
    throw new GraphQLError("Post with this title already exists.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });
  }
  const existingSlug = await context.prisma.post.count({
    where: { slug, publicationId, authorId: userId },
  });
  if (existingSlug > 0) {
    throw new GraphQLError("Post with this slug already exists.", {
      extensions: {
        http: { status: 400 },
        code: "BAD_USER_INPUT",
      },
    });
  }
  return context.prisma.post.create({
    data: {
      publicationId,
      ...(issueId ? { issueId } : {}),
      title,
      slug,
      body,
      ...(coverImageUrl ? { coverImageUrl } : {}),
      ...(status ? { status } : { status: "DRAFT" }),
      authorId: userId,
    },
  });
}

/**
 * Attaches an existing post to a given issue.
 */
export async function attachPostToIssue(
  context: Context,
  issueId: string,
  postId: string
) {
  await authorizedOrThrow(context, postId);
  await IssueService.authorizedOrThrow(
    context,
    issueId,
    "You are not authorized to publish this post to this issue."
  );
  return context.prisma.post.update({
    where: { id: postId },
    data: {
      issue: {
        connect: { id: issueId },
      },
    },
    include: {
      issue: true,
    },
  });
}

/**
 * Publishes a post if the authenticated user is its author.
 */
export async function publishPost(context: Context, postId: string) {
  await authorizedOrThrow(context, postId);
  const post = context.prisma.post.update({
    where: { id: postId },
    data: {
      status: "PUBLISHED",
    },
  });
  return post;
}

/**
 * Updates a post and optionally moves it to a different publication or issue.
 * Performs validation for duplicates, empty fields, and ownership.
 */
export async function updatePost(
  context: Context,
  postId: string,
  issueId: InputMaybe<string> | undefined,
  publicationId: InputMaybe<string> | undefined,
  title: InputMaybe<string> | undefined,
  slug: InputMaybe<string> | undefined,
  body: InputMaybe<string> | undefined,
  coverImageUrl: InputMaybe<string> | undefined,
  status: InputMaybe<PostStatus> | undefined
) {
  const userId = await authorizedOrThrow(context, postId);

  if (title !== null && title !== undefined && !title.trim()) {
    throw new GraphQLError("Title cannot be empty.", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }

  if (slug !== null && slug !== undefined && !slug.trim()) {
    throw new GraphQLError("Slug cannot be empty.", {
      extensions: {
        code: "BAD_USER_INPUT",
        http: { status: 400 },
      },
    });
  }

  const currentPost = await context.prisma.post.findUniqueOrThrow({
    where: { id: postId },
    select: { publicationId: true },
  });

  const targetPublicationId = publicationId ?? currentPost?.publicationId;

  // Check for duplicate slug (excluding current post)
  if (slug !== null && slug !== undefined) {
    const existingSlug = await context.prisma.post.count({
      where: {
        slug: slug.trim(),
        publicationId: targetPublicationId,
        authorId: userId,
        id: { not: postId },
      },
    });
    if (existingSlug > 0) {
      throw new GraphQLError("Post with this slug already exists.", {
        extensions: {
          http: { status: 409 },
          code: "BAD_USER_INPUT",
        },
      });
    }
  }

  if (title !== null && title !== undefined) {
    const existingTitle = await context.prisma.post.count({
      where: {
        title: title.trim(),
        authorId: userId,
        publicationId: targetPublicationId,
        id: { not: postId },
      },
    });
    if (existingTitle > 0) {
      throw new GraphQLError("Post with this title already exists.", {
        extensions: {
          http: { status: 409 },
          code: "BAD_USER_INPUT",
        },
      });
    }
  }

  // Check publication ownership if changing publication
  if (publicationId !== null && publicationId !== undefined) {
    await PublicationService.authorizedOrThrow(
      context,
      publicationId,
      "You are not authorized to move this post to this publication."
    );
  }

  // Check issue ownership if attaching to issue
  if (issueId !== null && issueId !== undefined) {
    await IssueService.authorizedOrThrow(
      context,
      issueId,
      "You are not authorized to move this post to this issue."
    );
  }

  // Build update data
  const data: Prisma.PostUpdateInput = {};

  if (title !== null && title !== undefined) {
    data.title = title.trim();
  }
  if (slug !== null && slug !== undefined) {
    data.slug = slug.trim();
  }
  if (body !== null && body !== undefined) {
    data.body = body.trim();
  }
  if (coverImageUrl !== null && coverImageUrl !== undefined) {
    data.coverImageUrl = coverImageUrl.trim() || null;
  }
  if (status !== null && status !== undefined) {
    data.status = status;
  }
  if (publicationId !== null && publicationId !== undefined) {
    data.publication = { connect: { id: publicationId } };
  }
  if (issueId !== null && issueId !== undefined) {
    data.issue = { connect: { id: issueId } };
  } else if (issueId === null) {
    // Explicitly disconnect from issue
    data.issue = { disconnect: true };
  }

  // Ensure at least one field is being updated
  fieldsToUpdateOrThrow(data);

  return context.prisma.post.update({
    where: { id: postId },
    data,
  });
}

/**
 * Deletes a post if the authenticated user is its author.
 * Related data (e.g., issue references) are automatically removed
 * via cascading foreign-key constraints in the Prisma schema.
 */
export async function deletePost(context: Context, postId: string) {
  await authorizedOrThrow(context, postId);

  return context.prisma.post.delete({
    where: { id: postId },
    include: {
      publication: true,
      issue: true,
    },
  });
}
