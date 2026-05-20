import { defineConfig } from 'drizzle-kit'

const packageDir = new URL('.', import.meta.url).pathname

const readEnv = (name: string) =>
  (
    globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | undefined> }
    }
  ).process?.env?.[name]

export default defineConfig({
  schema: `${packageDir}src/schema/index.ts`,
  out: `${packageDir}drizzle`,
  dialect: 'sqlite',
  driver: 'd1-http',
  dbCredentials: {
    accountId: readEnv('CLOUDFLARE_ACCOUNT_ID') ?? '',
    databaseId:
      readEnv('CLOUDFLARE_D1_DATABASE_ID') ??
      readEnv('CLOUDFLARE_DATABASE_ID') ??
      '',
    token:
      readEnv('CLOUDFLARE_D1_TOKEN') ??
      readEnv('CLOUDFLARE_API_TOKEN') ??
      '',
  },
})
