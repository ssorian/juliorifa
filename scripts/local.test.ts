import assert from 'node:assert/strict'
import test from 'node:test'
import dotenv from 'dotenv'
import { resolveStorageConfig } from '../src/lib/storage/configuration'
import { assertLoopback, localEnv, plan } from './local'

const remote = 'https://remote.example.com'
const hostile: Record<string, string> = Object.fromEntries(
  [
    'DATABASE_URL',
    'BETTER_AUTH_URL',
    'SERVER_URL',
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_SECRETS',
    'BETTER_AUTH_TRUSTED_ORIGINS',
    'STORAGE_DRIVER',
    'S3_ENDPOINT',
    'S3_REGION',
    'S3_BUCKET',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'SUPABASE_URL',
    'SUPABASE_SECRET_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_STORAGE_BUCKET',
    'RESEND_API_KEY',
    'EMAIL_FROM',
    'CRON_SECRET',
    'JOBS_ENABLED',
    'NODE_ENV',
    'PAYMENT_BANK',
    'PAYMENT_BENEFICIARY',
    'PAYMENT_ACCOUNT',
    'PAYMENT_INSTRUCTIONS',
  ].map((name) => [name, remote]),
)

test('local constants beat hostile remote values and survive dotenv', () => {
  const env = localEnv({ ...hostile, PATH: '/bin' })
  for (const name of Object.keys(hostile))
    assert.ok(!env[name]?.includes('remote.example.com'), name)
  assert.equal(env.PATH, '/bin')
  assert.equal(env.NODE_ENV, 'development')
  assert.equal(env.JOBS_ENABLED, 'false')
  assert.equal(env.BETTER_AUTH_URL, 'http://localhost:3000')
  assert.equal(env.SERVER_URL, 'http://localhost:3000')
  assert.equal(new URL(env.DATABASE_URL!).host, '127.0.0.1:55460')
  assert.equal(env.SUPABASE_URL, '')
  dotenv.populate(env, hostile)
  assert.equal(env.SUPABASE_URL, '')
  assert.equal(env.RESEND_API_KEY, '')
  const storage = resolveStorageConfig(env)
  assert.equal(storage.driver, 's3')
  assertLoopback(env)
})

test('non-loopback database or storage is refused', () => {
  const env = localEnv({})
  for (const change of [
    { DATABASE_URL: 'postgres://u:p@db.example.com:5432/x' },
    { DATABASE_URL: `${env.DATABASE_URL}?host=db.example.com` },
    { DATABASE_URL: '' },
    { S3_ENDPOINT: remote },
  ])
    assert.throws(() => assertLoopback({ ...env, ...change }), /loopback/)
})

test('commands plan their steps', () => {
  assert.throws(() => plan(['reset']), /--yes/)
  assert.throws(() => plan(['reset', '--force']), /--yes/)
  assert.deepEqual(plan(['reset', '--yes']), [['compose', 'down', '--volumes']])
  assert.deepEqual(plan(['down']), [['compose', 'down']])
  assert.deepEqual(plan(['setup']), [...plan(['up']), ...plan(['migrate']), ...plan(['seed'])])
  assert.deepEqual(plan(['admin', 'a@b.co'])[0].slice(-3), ['--email', 'a@b.co', '--confirm-promote'])
  for (const bad of [[], ['nope'], ['admin'], ['admin', '--x'], ['up', 'x']])
    assert.throws(() => plan(bad), /Usage/)
})
