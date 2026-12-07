import { config } from 'dotenv'
import { defineConfig } from 'prisma/config'

config({ path: ['.env.local', '.env'] })

function databaseUrlForCli() {
  const directUrl = process.env.DATABASE_URL_UNPOOLED?.trim()
  if (directUrl) return directUrl

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) return undefined

  const url = new URL(databaseUrl)
  if (/^[^.]+-pooler\..+\.neon\.tech$/i.test(url.hostname)) {
    url.hostname = url.hostname.replace(/-pooler\./i, '.')
    url.searchParams.delete('pgbouncer')
    return url.toString()
  }
  return databaseUrl
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrlForCli(),
  },
})
