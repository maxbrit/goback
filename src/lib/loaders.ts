// lib/loaders.ts
import DataLoader from 'dataloader';
import type { PrismaClient, User, Publication, Issue, Post, UserSubscription } from '@prisma/client';

export function createLoaders(prisma: PrismaClient) {
  return {
    // Single entity loaders
    userLoader: new DataLoader<string, User>(async (userIds) => {
      const users = await prisma.user.findMany({
        where: { id: { in: [...userIds] } }
      });
      const userMap = new Map(users.map(u => [u.id, u]));
      return userIds.map(id => {
        const user = userMap.get(id);
        if (!user) throw new Error(`User with id ${id} not found`);
        return user;
      });
    }),
    
    publicationLoader: new DataLoader<string, Publication>(async (pubIds) => {
      const pubs = await prisma.publication.findMany({
        where: { id: { in: [...pubIds] } }
      });
      const pubMap = new Map(pubs.map(p => [p.id, p]));
      return pubIds.map(id => {
        const pub = pubMap.get(id);
        if (!pub) throw new Error(`Publication with id ${id} not found`);
        return pub;
      });
    }),

    issueLoader: new DataLoader<string, Issue | null>(async (issueIds) => {
      const issues = await prisma.issue.findMany({
        where: { id: { in: [...issueIds] } }
      });
      const issueMap = new Map(issues.map(i => [i.id, i]));
      return issueIds.map(id => issueMap.get(id) ?? null);
    }),

    // Batch loaders for one-to-many relationships
    postsByPublicationLoader: new DataLoader<string, Post[]>(async (publicationIds) => {
      const posts = await prisma.post.findMany({
        where: { publicationId: { in: [...publicationIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const postsByPub = new Map<string, Post[]>();
      for (const post of posts) {
        const existing = postsByPub.get(post.publicationId) || [];
        existing.push(post);
        postsByPub.set(post.publicationId, existing);
      }
      
      return publicationIds.map(id => postsByPub.get(id) ?? []);
    }),

    postsByIssueLoader: new DataLoader<string, Post[]>(async (issueIds) => {
      const posts = await prisma.post.findMany({
        where: { issueId: { in: [...issueIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const postsByIssue = new Map<string, Post[]>();
      for (const post of posts) {
        if (post.issueId) {
          const existing = postsByIssue.get(post.issueId) || [];
          existing.push(post);
          postsByIssue.set(post.issueId, existing);
        }
      }
      
      return issueIds.map(id => postsByIssue.get(id) ?? []);
    }),

    postsByAuthorLoader: new DataLoader<string, Post[]>(async (authorIds) => {
      const posts = await prisma.post.findMany({
        where: { authorId: { in: [...authorIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const postsByAuthor = new Map<string, Post[]>();
      for (const post of posts) {
        const existing = postsByAuthor.get(post.authorId) || [];
        existing.push(post);
        postsByAuthor.set(post.authorId, existing);
      }
      
      return authorIds.map(id => postsByAuthor.get(id) ?? []);
    }),

    issuesByPublicationLoader: new DataLoader<string, Issue[]>(async (publicationIds) => {
      const issues = await prisma.issue.findMany({
        where: { publicationId: { in: [...publicationIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const issuesByPub = new Map<string, Issue[]>();
      for (const issue of issues) {
        const existing = issuesByPub.get(issue.publicationId) || [];
        existing.push(issue);
        issuesByPub.set(issue.publicationId, existing);
      }
      
      return publicationIds.map(id => issuesByPub.get(id) ?? []);
    }),

    publicationsByAuthorLoader: new DataLoader<string, Publication[]>(async (authorIds) => {
      const publications = await prisma.publication.findMany({
        where: { authorId: { in: [...authorIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const pubsByAuthor = new Map<string, Publication[]>();
      for (const pub of publications) {
        const existing = pubsByAuthor.get(pub.authorId) || [];
        existing.push(pub);
        pubsByAuthor.set(pub.authorId, existing);
      }
      
      return authorIds.map(id => pubsByAuthor.get(id) ?? []);
    }),

    subscriptionsByUserLoader: new DataLoader<string, UserSubscription[]>(async (userIds) => {
      const subs = await prisma.userSubscription.findMany({
        where: { userId: { in: [...userIds] } },
        orderBy: { createdAt: 'desc' }
      });
      
      const subsByUser = new Map<string, UserSubscription[]>();
      for (const sub of subs) {
        const existing = subsByUser.get(sub.userId) || [];
        existing.push(sub);
        subsByUser.set(sub.userId, existing);
      }
      
      return userIds.map(id => subsByUser.get(id) ?? []);
    }),
  };
}