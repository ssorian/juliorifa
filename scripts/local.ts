// Local development stack. Every command runs against the loopback containers of
// compose.yaml, never against whatever the developer's dotenv files point at.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { AwsClient } from 'aws4fetch'

const APP_URL = 'http://localhost:3000'
const DATABASE_URL = 'postgres://chuyx:chuyx-local-only@127.0.0.1:55460/chuyx'
const S3 = {
  S3_ENDPOINT: 'http://127.0.0.1:55470',
  S3_REGION: 'us-east-1',
  S3_BUCKET: 'chuyx-assets',
  S3_ACCESS_KEY_ID: 'chuyx-local',
  S3_SECRET_ACCESS_KEY: 'chuyx-local-only-secret',
}
// Blank (not absent) keys: dotenv, Vite and Nitro never override existing ones.
const BLANK = [
  'BETTER_AUTH_SECRETS',
  'BETTER_AUTH_TRUSTED_ORIGINS',
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_STORAGE_BUCKET',
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'CRON_SECRET',
  'PAYMENT_BANK',
  'PAYMENT_BENEFICIARY',
  'PAYMENT_ACCOUNT',
  'PAYMENT_INSTRUCTIONS',
]

export function localEnv(
  base: Record<string, string | undefined>,
): Record<string, string | undefined> {
  return {
    ...base,
    ...Object.fromEntries(BLANK.map((name) => [name, ''])),
    DATABASE_URL,
    BETTER_AUTH_URL: APP_URL,
    SERVER_URL: APP_URL,
    BETTER_AUTH_SECRET: 'chuyx-local-development-only-secret-0000',
    BETTER_AUTH_TELEMETRY: '0',
    STORAGE_DRIVER: 's3',
    ...S3,
    NODE_ENV: 'development',
    JOBS_ENABLED: 'false',
  }
}

export function assertLoopback(env: Record<string, string | undefined>) {
  for (const name of ['DATABASE_URL', 'S3_ENDPOINT']) {
    let url: URL | undefined
    try {
      url = new URL(env[name] ?? '')
    } catch {
      /* Refused below. */
    }
    // A query string could redirect pg to another host (?host=).
    if (!url || url.search || !['127.0.0.1', 'localhost'].includes(url.hostname))
      throw new Error(`Refused: ${name} must point at loopback`)
  }
}

const USAGE =
  'Usage: local.ts up | down | reset --yes | migrate | seed | admin <email> | dev | setup'

// 'compose' and 'bucket' are built-in steps; anything else is a Node argv.
export function plan(args: string[]): string[][] {
  const [command, ...rest] = args
  if (command === 'reset') {
    if (rest.length !== 1 || rest[0] !== '--yes')
      throw new Error('Reset deletes all local data: pass --yes')
    return [['compose', 'down', '--volumes']]
  }
  if (command === 'admin') {
    if (rest.length !== 1 || !rest[0].includes('@') || rest[0].startsWith('-'))
      throw new Error(USAGE)
    return [
      // prettier-ignore
      ['--import', 'tsx', 'scripts/promote-admin.ts', '--email', rest[0], '--confirm-promote'],
    ]
  }
  if (rest.length) throw new Error(USAGE)
  switch (command) {
    case 'up':
      return [['compose', 'up', '--detach', '--wait'], ['bucket']]
    case 'down':
      return [['compose', 'down']]
    case 'migrate':
      return [['node_modules/drizzle-kit/bin.cjs', 'migrate']]
    case 'seed':
      return [['--import', 'tsx', 'scripts/seed.ts', '--execute']]
    case 'dev':
      // prettier-ignore
      return [['node_modules/vite/bin/vite.js', 'dev', '--port', '3000', '--strictPort']]
    case 'setup':
      return [...plan(['up']), ...plan(['migrate']), ...plan(['seed'])]
    default:
      throw new Error(USAGE)
  }
}

// Private bucket (no policy). Idempotent: an already owned bucket is success.
async function ensureBucket() {
  const client = new AwsClient({
    accessKeyId: S3.S3_ACCESS_KEY_ID,
    secretAccessKey: S3.S3_SECRET_ACCESS_KEY,
    service: 's3',
    region: S3.S3_REGION,
    retries: 0,
  })
  const response = await client.fetch(`${S3.S3_ENDPOINT}/${S3.S3_BUCKET}`, {
    method: 'PUT',
    headers: {
      'x-amz-content-sha256': createHash('sha256').update('').digest('hex'),
    },
    signal: AbortSignal.timeout(30_000),
  })
  const body = await response.text()
  if (
    !response.ok &&
    !(response.status === 409 && body.includes('BucketAlreadyOwnedByYou'))
  )
    throw new Error(`Bucket creation failed with status ${response.status}`)
  console.info(`Bucket ${S3.S3_BUCKET} ready.`)
}

function run(
  command: string,
  args: string[],
  env: Record<string, string | undefined>,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env,
    })
    const forward = (signal: NodeJS.Signals) => child.kill(signal)
    process.on('SIGINT', forward).on('SIGTERM', forward)
    child.on('error', reject)
    child.on('exit', (code, signal) => {
      process.off('SIGINT', forward).off('SIGTERM', forward)
      resolve(code ?? 128 + (signal ? constants.signals[signal] : 0))
    })
  })
}

async function main(args: string[]) {
  const steps = plan(args)
  const env = localEnv(process.env)
  assertLoopback(env)
  for (const [step, ...rest] of steps) {
    if (step === 'bucket') {
      await ensureBucket()
      continue
    }
    const code =
      step === 'compose'
        ? await run(
            'docker',
            // --env-file /dev/null: compose must not read the project's dotenv.
            // prettier-ignore
            ['compose', '--env-file', '/dev/null', '--project-name', 'chuyx-rifas', '--file', 'compose.yaml', ...rest],
            env,
          )
        : await run(process.execPath, [step, ...rest], env)
    if (code !== 0) return code
  }
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    process.exitCode = await main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Command failed')
    process.exitCode = 1
  }
}
