import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { assetsToDelete, syncCommands, type ViteManifest } from './deploy-plan.ts'

const MANIFEST_KEY = '.vite/manifest.json'
const ASSETS_PREFIX = 'assets/'

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. Set it as a variable on this job's GitHub environment.`)
  }

  return value
}

function aws(args: string[]): string {
  return execFileSync('aws', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
}

function listKeys(bucket: string, prefix: string): string[] {
  const keysJson = aws([
    's3api', 'list-objects-v2', '--bucket', bucket, '--prefix', prefix,
    '--query', 'Contents[].Key', '--output', 'json',
  ])

  return JSON.parse(keysJson) ?? []
}

function readLiveManifest(bucket: string): ViteManifest | null {
  if (!listKeys(bucket, MANIFEST_KEY).includes(MANIFEST_KEY)) {
    return null
  }

  const manifestUrl = `s3://${bucket}/${MANIFEST_KEY}`
  try {
    return JSON.parse(aws(['s3', 'cp', manifestUrl, '-']))
  } catch (error) {
    throw new Error(`Cannot read ${manifestUrl}. Replace it with the live build's manifest, or delete it to deploy without pruning.`, { cause: error })
  }
}

function readBuiltManifest(distDirectory: string): ViteManifest {
  const manifestPath = `${distDirectory}/${MANIFEST_KEY}`
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    throw new Error(`Cannot read ${manifestPath}; the build must run with build.manifest: true.`, { cause: error })
  }
}

function pruneAssets(bucket: string, previousManifest: ViteManifest | null, newManifest: ViteManifest): void {
  if (previousManifest === null) {
    console.log(`::warning::s3://${bucket}/${MANIFEST_KEY} was missing, so no assets were pruned. The next deploy prunes them.`)

    return
  }

  const bucketAssets = listKeys(bucket, ASSETS_PREFIX)
  const prunedAssets = assetsToDelete({ bucketAssets, previousManifest, newManifest })
  if (prunedAssets.length === 0) {
    return
  }

  deleteObjects(bucket, prunedAssets)
  console.log(`Pruned ${prunedAssets.length} assets:\n${prunedAssets.join('\n')}`)
}

/** delete-objects exits 0 even when some keys fail, so its Errors list is checked here. */
function deleteObjects(bucket: string, keys: string[]): void {
  const deleteRequest = JSON.stringify({ Objects: keys.map((key) => ({ Key: key })), Quiet: true })
  const response = aws(['s3api', 'delete-objects', '--bucket', bucket, '--delete', deleteRequest, '--output', 'json'])
  const failedDeletes = response.trim() ? JSON.parse(response).Errors ?? [] : []
  if (failedDeletes.length > 0) {
    throw new Error(`Could not delete from s3://${bucket}: ${JSON.stringify(failedDeletes)}`)
  }
}

function invalidateEverything(distributionId: string): void {
  const invalidationId = aws([
    'cloudfront', 'create-invalidation', '--distribution-id', distributionId, '--paths', '/*',
    '--query', 'Invalidation.Id', '--output', 'text',
  ]).trim()
  console.log(`Waiting for invalidation ${invalidationId}`)
  aws(['cloudfront', 'wait', 'invalidation-completed', '--distribution-id', distributionId, '--id', invalidationId])
}

function deploy(distDirectory: string): void {
  const bucket = requireEnvironmentVariable('FRONTEND_BUCKET')
  const distributionId = requireEnvironmentVariable('DISTRIBUTION_ID')
  const newManifest = readBuiltManifest(distDirectory)
  const previousManifest = readLiveManifest(bucket)

  for (const syncCommand of syncCommands({ distDirectory, bucket })) {
    console.log(aws(syncCommand))
  }
  pruneAssets(bucket, previousManifest, newManifest)
  invalidateEverything(distributionId)
}

deploy(process.argv[2] ?? 'dist')
