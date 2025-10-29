export const typeDefs = /* GraphQL */ `
scalar DateTime

enum PostStatus {
  DRAFT
  SCHEDULED
  PUBLISHED
  ARCHIVED
}

enum IssueStatus {
  DRAFT
  SCHEDULED
  PUBLISHED
  ARCHIVED
}

type User {
  id: ID!
  username: String
  email: String
  bio: String
  avatarUrl: String
  createdAt: DateTime!

  # Relations
  subscriptions: [UserSubscription!]!
  publications: [Publication!]!
  posts: [Post!]!
}

type Publication {
  id: ID!
  title: String!
  description: String!
  createdAt: DateTime!
  updatedAt: DateTime!
  handle: String!

  # Relations
  author: User!
  issues: [Issue!]!
  posts: [Post!]!
}

type Post {
  id: ID!
  slug: String!
  title: String!
  body: String!
  coverImageUrl: String
  publishedAt: DateTime
  createdAt: DateTime!
  updatedAt: DateTime!
  status: PostStatus!

  # Relations
  publication: Publication!
  author: User!
  issue: Issue
}

type Issue {
  id: ID!
  title: String!
  description: String
  scheduledFor: DateTime
  sentAt: DateTime
  createdAt: DateTime!
  status: IssueStatus!

  # Relations
  posts: [Post!]!
  publication: Publication!
  author: User!
}

type UserSubscription {
  id: ID!
  createdAt: DateTime!

  # Relations
  user: User!
  publication: Publication!
}

type PostEdge {
  node: Post!
  cursor: String!
}
type PageInfo {
  hasPreviousPage: Boolean!
  hasNextPage: Boolean!
  endCursor: String
  startCursor: String
}
type PostConnection {
  totalCount: Int!
  edges: [PostEdge!]!
  pageInfo: PageInfo!
  posts: [Post!]!
}
type PublicationEdge {
  node: Publication!
  cursor: String!
}
type PublicationConnection {
  totalCount: Int!
  edges: [PublicationEdge!]!
  pageInfo: PageInfo!
  publications: [Publication!]!
}

# ---------------------------------------------
# Root Queries
# ---------------------------------------------

type Query {
  # User-related
  me: User
  user(id: ID, username: String): User

  # Publications
  publication(id: ID, handle: String): Publication
  publications(
    limit: Int
    endCursor: String
    startCursor: String
    authorId: String
  ): PublicationConnection!

  # Posts
  post(id: ID!): Post
  posts(
    limit: Int
    endCursor: String
    startCursor: String
    authorId: String
    publicationId: String
    issueId: String
    status: PostStatus
  ): PostConnection!

  # Issue
  issue(id: ID!): Issue
  issues(publicationId: ID!): [Issue!]!

  # UserSubscriptions
  userSubscriptions(publicationId: ID!): [UserSubscription!]!
}

# ---------------------------------------------
# Root Mutations
# ---------------------------------------------

type Mutation {
  # User
  updateUser(username: String, bio: String, avatarUrl: String): User!
  deleteUser(userId: ID!): User!

  createPublication(title: String!, handle: String!, description: String!): Publication!
  updatePublication(
    publicationId: ID!
    title: String
    description: String
  ): Publication!
  deletePublication(publicationId: ID!): Publication!

  createPost(
    publicationId: ID!
    issueId: ID
    title: String!
    slug: String!
    body: String!
    coverImageUrl: String
    status: PostStatus
  ): Post!

  updatePost(
    postId: ID!
    issueId: ID
    publicationId: ID
    title: String
    slug: String
    body: String
    coverImageUrl: String
    status: PostStatus
  ): Post!

  deletePost(postId: ID!): Post!

  publishPost(postId: ID!): Post!

  createIssue(publicationId: ID!, title: String!, description: String, status: IssueStatus): Issue!
  updateIssue(issueId: ID!, title: String, description: String, status: IssueStatus): Issue!
  publishIssue(issueId: ID!): Issue!
  deleteIssue(issueId: ID!): Issue!
  
  attachPostToIssue(issueId: ID!, postId: ID!): Post!

  subscribe(handle: String!): Publication!
  unsubscribe(handle: String!): Publication!
}
`;

export default typeDefs;
