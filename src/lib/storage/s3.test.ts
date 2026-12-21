import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { resolveStorageConfig } from './configuration'
import { createS3Bucket } from './s3'
import { boundedStorageFetch, createStorage } from './supabase'

const env = {
  STORAGE_DRIVER: 's3',
  S3_ENDPOINT: 'https://ref.storage.supabase.co/storage/v1/s3',
  S3_REGION: 'us-east-2',
  S3_BUCKET: 'assets',
  S3_ACCESS_KEY_ID: 'test-id',
  S3_SECRET_ACCESS_KEY: 'test-secret',
}
const config = {
  driver: 's3' as const,
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  bucket: env.S3_BUCKET,
  accessKeyId: env.S3_ACCESS_KEY_ID,
  secretAccessKey: env.S3_SECRET_ACCESS_KEY,
}
const key = 'images/11111111-1111-4111-8111-111111111111'
const code = { code: 'STORAGE_NOT_CONFIGURED' }
const sha = (value: string) => createHash('sha256').update(value).digest('hex')

function harness(reply: () => Response) {
  const requests: Request[] = []
  const transport: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init))
    return reply()
  }
  const bucket = createS3Bucket(
    config,
    boundedStorageFetch(new URL(config.endpoint).origin, transport),
  )
  return { requests, bucket }
}

test('supabase stays the default and keeps its shape', () => {
  const supabase = {
    SUPABASE_URL: 'https://ref.supabase.co',
    SUPABASE_SECRET_KEY: 'secret',
    SUPABASE_STORAGE_BUCKET: 'assets',
  }
  const expected = {
    url: 'https://ref.supabase.co',
    bucket: 'assets',
    secretKey: 'secret',
  }
  assert.deepEqual(resolveStorageConfig(supabase), expected)
  assert.deepEqual(
    resolveStorageConfig({ ...env, ...supabase, STORAGE_DRIVER: 'supabase' }),
    expected,
  )
  assert.throws(() => resolveStorageConfig({ ...env, STORAGE_DRIVER: undefined }), code)
})

test('s3 configuration is parsed and validated', () => {
  assert.deepEqual(resolveStorageConfig(env), config)
  const local = 'http://127.0.0.1:55470'
  assert.deepEqual(resolveStorageConfig({ ...env, S3_ENDPOINT: local }), {
    ...config,
    endpoint: local,
  })
  for (const driver of ['', 'S3', 'minio'])
    assert.throws(() => resolveStorageConfig({ ...env, STORAGE_DRIVER: driver }), code)
  for (const name of Object.keys(env).slice(1))
    assert.throws(() => resolveStorageConfig({ ...env, [name]: '' }), code, name)
  for (const endpoint of [
    'nope',
    'http://example.com',
    'ftp://localhost',
    'https://u:p@example.com',
    'https://example.com?x=1',
    'https://example.com#x',
  ])
    assert.throws(() => resolveStorageConfig({ ...env, S3_ENDPOINT: endpoint }), code, endpoint)
  assert.throws(() => resolveStorageConfig({ ...env, S3_BUCKET: 'a/b' }), code)
})

test('upload signs a path-style PUT that never overwrites', async () => {
  const { requests, bucket } = harness(() => new Response(null, { status: 200 }))
  const options = { contentType: 'image/png', cacheControl: '0', upsert: false }
  assert.deepEqual(await bucket.upload(key, Buffer.from('abc'), options), { error: null })
  const [request] = requests
  assert.equal(request.method, 'PUT')
  assert.equal(request.url, `${config.endpoint}/assets/${key}`)
  assert.equal(request.headers.get('content-type'), 'image/png')
  assert.equal(request.headers.get('cache-control'), '0')
  assert.equal(request.headers.get('if-none-match'), '*')
  assert.equal(request.headers.get('x-amz-content-sha256'), sha('abc'))
  assert.match(
    request.headers.get('authorization')!,
    /^AWS4-HMAC-SHA256 Credential=test-id\/\d{8}\/us-east-2\/s3\/aws4_request, SignedHeaders=.*if-none-match/,
  )
  assert.equal(await request.text(), 'abc')
  await bucket.upload(key, Buffer.from('abc'), { ...options, upsert: true })
  assert.equal(requests[1].headers.get('if-none-match'), null)
})

test('remove is idempotent and does not retry', async () => {
  let status = 404
  const { requests, bucket } = harness(() => new Response(null, { status }))
  assert.deepEqual(await bucket.remove([key, key]), { error: null })
  assert.deepEqual(
    requests.map((r) => [r.method, r.url]),
    Array(2).fill(['DELETE', `${config.endpoint}/assets/${key}`]),
  )
  status = 503
  assert.ok((await bucket.remove([key])).error)
  assert.equal(requests.length, 3)
})

test('signed URL is a presigned GET with the requested expiry', async () => {
  const { requests, bucket } = harness(() => new Response())
  const { data } = await bucket.createSignedUrl(key, 60)
  const url = new URL(data!.signedUrl)
  assert.equal(url.origin + url.pathname, `${config.endpoint}/assets/${key}`)
  assert.equal(url.searchParams.get('X-Amz-Expires'), '60')
  assert.match(url.searchParams.get('X-Amz-Signature')!, /^[0-9a-f]{64}$/)
  assert.ok(!url.href.includes(config.secretAccessKey))
  assert.equal(requests.length, 0)
})

test('download returns the typed bytes', async () => {
  const { bucket } = harness(
    () => new Response('abc', { headers: { 'content-type': 'image/png' } }),
  )
  const { data } = await bucket.download(key)
  assert.equal(data!.type, 'image/png')
  assert.equal(await data!.text(), 'abc')
})

test('provider failures and oversize downloads are sanitized', async () => {
  for (const reply of [
    () => new Response('<Error>provider secret</Error>', { status: 412 }),
    () => new Response('x', { headers: { 'content-length': String(11 * 1024 * 1024) } }),
    () => new Response(new Uint8Array(10 * 1024 * 1024 + 1)),
  ]) {
    const { bucket } = harness(reply)
    const result = await bucket.download(key)
    assert.equal(result.data, null)
    assert.ok(result.error)
    assert.ok(!String(result.error).includes('provider secret'))
    const storage = createStorage(config, bucket)
    await assert.rejects(
      storage.download('proofs/11111111-1111-4111-8111-111111111111', 'image/png', 3),
      { code: 'STORAGE_UNAVAILABLE' },
    )
  }
})
