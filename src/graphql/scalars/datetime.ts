import { GraphQLScalarType, Kind } from "graphql";

export const DateTime = new GraphQLScalarType({
  name: "DateTime",
  description: "ISO-8601 compliant DateTime scalar",
  serialize(value) {
    return new Date(value as any).toISOString();
  },
  parseValue(value) {
    return new Date(value as any);
  },
  parseLiteral(ast) {
    return ast.kind === Kind.STRING ? new Date(ast.value) : null;
  },
});
