import { DomainError } from '../../modules/purchases/domain'

export interface SupabaseStorageConfig {
  driver?: 'supabase'
  url: string
  bucket: string
  secretKey: string
}
export interface S3StorageConfig {
  driver: 's3'
  endpoint: string
  region: string
  bucket: string
  // Lets callers read the Supabase key off the union without narrowing.
  secretKey?: never
  accessKeyId: string
  secretAccessKey: string
}
export type StorageConfig = SupabaseStorageConfig | S3StorageConfig

type Env = Record<string, string | undefined>

function assertBucket(bucket: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(bucket))
    throw new DomainError('STORAGE_NOT_CONFIGURED')
}
function assertServerUrl(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new DomainError('STORAGE_NOT_CONFIGURED')
  }
  if (
    (url.protocol !== 'https:' &&
      !(
        url.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      )) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new DomainError('STORAGE_NOT_CONFIGURED')
}

export function resolveStorageConfig(env: Env): StorageConfig {
  const driver = env.STORAGE_DRIVER ?? 'supabase'
  if (driver === 's3') return resolveS3Config(env)
  if (driver !== 'supabase') throw new DomainError('STORAGE_NOT_CONFIGURED')
  const url = env.SUPABASE_URL
  // Explicit legacy server-key alias; never use anon/publishable browser keys.
  const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY
  const bucket = env.SUPABASE_STORAGE_BUCKET
  if (!url || !secretKey || !bucket)
    throw new DomainError('STORAGE_NOT_CONFIGURED')
  assertBucket(bucket)
  assertServerUrl(url)
  return { url, bucket, secretKey }
}

// Server-only access keys: on Supabase they bypass RLS.
function resolveS3Config(env: Env): S3StorageConfig {
  const endpoint = env.S3_ENDPOINT
  const region = env.S3_REGION
  const bucket = env.S3_BUCKET
  const accessKeyId = env.S3_ACCESS_KEY_ID
  const secretAccessKey = env.S3_SECRET_ACCESS_KEY
  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey)
    throw new DomainError('STORAGE_NOT_CONFIGURED')
  assertBucket(bucket)
  assertServerUrl(endpoint)
  return {
    driver: 's3',
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
  }
}
