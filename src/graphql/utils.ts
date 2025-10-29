export const generateEmptyConnector = (hasPreviousPage: boolean) => {
    return {
        totalCount: 0,
        pageInfo: {
            hasNextPage: false,
            hasPreviousPage,
            endCursor: null,
            startCursor: null
        },
        edges: []
    }
}