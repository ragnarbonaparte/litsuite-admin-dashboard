import { ApolloServer } from '@apollo/server'
import { startServerAndCreateNextHandler } from '@as-integrations/next'
import { typeDefs } from '@/lib/graphql-schema'
import { resolvers } from '@/lib/graphql-resolvers'
import { verifyToken } from '@/lib/auth'
import { NextRequest } from 'next/server'

// Custom JSON scalar resolver
const JSONScalar = {
  serialize: (value: any) => value,
  parseValue: (value: any) => value,
  parseLiteral: (ast: any) => ast.value,
}

const server = new ApolloServer({
  typeDefs,
  resolvers: {
    ...resolvers,
    JSON: JSONScalar,
  },
})

const handler = startServerAndCreateNextHandler<NextRequest>(server, {
  context: async (req) => {
    const authHeader = req.headers.get('authorization')
    const token = authHeader?.replace('Bearer ', '') ||
      req.cookies.get('admin_token')?.value

    const user = token ? verifyToken(token) : null
    return { user, req }
  },
})

export async function GET(req: NextRequest) {
  return handler(req)
}

export async function POST(req: NextRequest) {
  return handler(req)
}
