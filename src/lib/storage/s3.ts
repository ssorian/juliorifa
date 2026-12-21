import '@tanstack/react-start/server-only'
import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'
import type { S3StorageConfig } from './configuration'
import type { StorageBucket } from './supabase'

// Path-style S3 bucket (RustFS, Supabase S3 endpoint). Every request goes through
// the injected bounded transport; signing never retries.
export function createS3Bucket(
  config: S3StorageConfig,
  send: typeof fetch,
): StorageBucket {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: 's3',
    region: config.region,
  })
  const base = `${config.endpoint.replace(/\/+$/, '')}/${config.bucket}`
  const objectUrl = (key: string) =>
    `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
  const failure = () => new Error('S3 request failed')

  async function request(
    method: 'PUT' | 'GET' | 'DELETE',
    key: string,
    body?: Uint8Array<ArrayBuffer>,
    headers: Record<string, string> = {},
  ) {
    const signed = await client.sign(objectUrl(key), {
      method,
      body,
      headers: {
        ...headers,
        'x-amz-content-sha256': createHash('sha256')
          .update(body ?? '')
          .digest('hex'),
      },
    })
    const response = await send(signed)
    // Always drain: releases the transport timer and enforces the size cap.
    const bytes = await response.arrayBuffer()
    return { response, bytes }
  }

  return {
    async upload(key, body, options) {
      try {
        const { response } = await request('PUT', key, new Uint8Array(body), {
          'content-type': options.contentType,
          'cache-control': options.cacheControl,
          ...(options.upsert ? {} : { 'if-none-match': '*' }),
        })
        return { error: response.ok ? null : failure() }
      } catch {
        return { error: failure() }
      }
    },
    async remove(keys) {
      try {
        for (const key of keys) {
          const { response } = await request('DELETE', key)
          if (!response.ok && response.status !== 404)
            return { error: failure() }
        }
        return { error: null }
      } catch {
        return { error: failure() }
      }
    },
    async createSignedUrl(key, ttl) {
      try {
        const url = new URL(objectUrl(key))
        url.searchParams.set('X-Amz-Expires', String(ttl))
        const signed = await client.sign(url.href, {
          method: 'GET',
          aws: { signQuery: true },
        })
        return { data: { signedUrl: signed.url }, error: null }
      } catch {
        return { data: null, error: failure() }
      }
    },
    async download(key) {
      try {
        const { response, bytes } = await request('GET', key)
        if (!response.ok) return { data: null, error: failure() }
        const type = response.headers.get('content-type') ?? ''
        return { data: new Blob([bytes], { type }), error: null }
      } catch {
        return { data: null, error: failure() }
      }
    },
  }
}
