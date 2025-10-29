import { DateTime } from "./scalars/datetime.js";
import type { Resolvers } from "./generated/resolvers-types.js";
import * as PublicationService from "../services/publication.service.js";
import * as PostService from "../services/post.service.js";
import * as IssueService from "../services/issue.service.js";
import * as UserService from "../services/user.service.js";



export const resolvers: Resolvers = {
  // ---------------------------------------------
  // Scalars
  // ---------------------------------------------
  DateTime,

  // ---------------------------------------------
  // Type Scalars (Relationships)
  // ---------------------------------------------
  Issue: {
    posts: (parent, _args, context) => {
        return context.loaders.postsByIssueLoader.load(parent.id);
    },
    publication: (parent, _args, context) => {
        return context.loaders.publicationLoader.load(parent.publicationId);
    },
    author: (parent, _args, context) => {
        return context.loaders.userLoader.load(parent.authorId);
    }
  },

  Post: {
    issue: (parent, _args, context) => {
        return parent.issueId ?
            context.loaders.issueLoader.load(parent.issueId)
            : null;
    },
    publication: (parent, _args, context) => {
        return context.loaders.publicationLoader.load(parent.publicationId);
    },
    author: (parent, _args, context) => {
        return context.loaders.userLoader.load(parent.authorId);
    }
  },

  Publication: {
    issues: (parent, _args, context) => {
        return context.loaders.issuesByPublicationLoader.load(parent.id);
    },
    posts: (parent, _args, context) => {
        return context.loaders.postsByPublicationLoader.load(parent.id);
    },
    author: (parent, _args, context) => {
        return context.loaders.userLoader.load(parent.authorId);
    }
  },

  UserSubscription: {
    publication: (parent, _args, context) => {
        return context.loaders.publicationLoader.load(parent.publicationId);
    },
    user: (parent, _args, context) => {
        return context.loaders.userLoader.load(parent.userId);
    }
  },

  User: {
    publications: (parent, _args, context) => {
        return context.loaders.publicationsByAuthorLoader.load(parent.id);
    },
    subscriptions: (parent, _args, context) => {
        return context.loaders.subscriptionsByUserLoader.load(parent.id);
    },
    posts: (parent, _args, context) => {
        return context.loaders.postsByAuthorLoader.load(parent.id);
    }
  },

  // ---------------------------------------------
  // Root Query Resolvers
  // ---------------------------------------------
  Query: {
    me: async (_p, _a, context) => {
        if (!context.userId) return null; 
        return context.prisma.user.findUnique({ where: { id: context.userId } })
    },
    user: async (_p, args, context) => {
        const { id, username } = args;
        return id ?
            context.prisma.user.findUnique({ where: { id }})
            : username ?
            context.prisma.user.findUnique({ where: { username }})
            : null;
    },
    publication: async (_p, args, context) => {
        const { id, handle } = args;
        return id ? 
            context.prisma.publication.findUnique({ where: { id }})
            : handle ?
            context.prisma.publication.findUnique({ where: { handle }})
            : null;
    },
    post: async (_p, args, context) => {
        return PostService.getPost(context, args.id);
    },
    posts: async (_p, args, context) => {
        return PostService.getPosts(
            context,
            args.endCursor,
            args.authorId,
            args.status,
            args.issueId,
            args.publicationId,
            args.limit ?? 10
        );
    },
    publications: async (_p, args, context) => {
        return PublicationService.getPublications(
            context,
            args.endCursor,
            args.authorId,
            args.limit ?? 10,
        );
    },
    issue: async (_p, args, context) => {
        return context.prisma.issue.findUnique({ where: { id: args.id } });
    },
    issues: async (_p, args, context) => {
        return context.prisma.issue.findMany({ where: { publicationId: args.publicationId } });
    },
    userSubscriptions: async (_p, args, context) => {
        return context.prisma.userSubscription.findMany({ where: { publicationId: args.publicationId } });
    }
  },

  // ---------------------------------------------
  // Root Mutation Resolvers
  // ---------------------------------------------
  Mutation: {
    createPublication: async (_p, args, context) => {
        return PublicationService.createPublication(
            context,
            args.title,
            args.handle,
            args.description
        )
    },
    createPost: async (_p, args, context) => {
        return PostService.createPost(
            context,
            args.publicationId,
            args.issueId,
            args.title,
            args.slug,
            args.body,
            args.coverImageUrl,
            args.status
        )
    },
    createIssue: async (_p, args, context) => {
        return IssueService.createIssue(
            context,
            args.publicationId,
            args.title,
            args.description,
            args.status
        )
    },
    updateIssue: async (_p, args, context) => {
        return IssueService.updateIssue(
            context,
            args.issueId,
            args.title,
            args.description
        )
    },
    updatePost: async (_p, args, context) => {
        return PostService.updatePost(
            context,
            args.postId,
            args.issueId,
            args.publicationId,
            args.title,
            args.slug,
            args.body,
            args.coverImageUrl,
            args.status
        )
    },
    updatePublication: async (_p, args, context) => {
        return PublicationService.updatePublication(
            context,
            args.publicationId,
            args.title,
            args.description
        )
    },
    publishIssue: async (_p, args, context) => {
        return IssueService.publishIssue(
            context,
            args.issueId
        )
    },
    publishPost: async (_p, args, context) => {
        return PostService.publishPost(
            context,
            args.postId
        )
    },
    attachPostToIssue: async (_p, args, context) => {
        return PostService.attachPostToIssue(
            context,
            args.issueId,
            args.postId
        )
    },
    updateUser: async (_p, args, context) => {
        return UserService.updateUser(
            context,
            args.username,
            args.bio,
            args.avatarUrl
        )
    },
    subscribe: async (_p, args, context) => {
        return UserService.subscribe(
            context,
            args.handle
        );
    },
    unsubscribe: async (_p, args, context) => {
        return UserService.unsubscribe(
            context,
            args.handle
        )
    },
    deleteIssue: async (_p, args, context) => {
        return IssueService.deleteIssue(context, args.issueId);
    },
    deletePost: async (_p, args, context) => {
        return PostService.deletePost(context, args.postId);
    },
    deletePublication: async (_p, args, context) => {
        return PublicationService.deletePublication(context, args.publicationId);
    },
    deleteUser: async (_p, args, context) => {
        return UserService.deleteUser(context, args.userId);
    }
  }
};
