import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from 'http';
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from '@as-integrations/express5';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import typeDefs from "./graphql/typeDefs.js";
import { resolvers } from "./graphql/resolvers.js";
import { createContext, type Context } from "./graphql/context.js";

dotenv.config();


const app = express();
// Our httpServer handles incoming requests to our Express app.
// Below, we tell Apollo Server to "drain" this httpServer,
// enabling our servers to shut down gracefully.
const httpServer = http.createServer(app);

const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
});

await server.start();

app.use(cors(), express.json());

app.use("/graphql", expressMiddleware(server, {
    context: createContext
}));

await new Promise<void>((resolve) =>
  httpServer.listen({ port: 4000 }, resolve),
);