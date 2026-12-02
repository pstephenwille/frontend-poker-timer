export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
export const NO_CACHE_CONTROL = 'no-cache'

export interface ManifestChunk {
  file: string
  css?: string[]
  assets?: string[]
}

export type ViteManifest = Record<string, ManifestChunk>

export interface PrunePlan {
  bucketAssets: string[]
  previousManifest: ViteManifest | null
  newManifest: ViteManifest
}

export function assetsToDelete({ bucketAssets, previousManifest, newManifest }: PrunePlan): string[] {
  if (previousManifest === null) {
    return []
  }

  const keptAssets = new Set([...filesNamedIn(previousManifest), ...filesNamedIn(newManifest)])

  return bucketAssets.filter((assetKey) => !keptAssets.has(assetKey))
}

function filesNamedIn(manifest: ViteManifest): string[] {
  return Object.values(manifest).flatMap((chunk) => [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])])
}

export interface SyncTarget {
  distDirectory: string
  bucket: string
}

/**
 * Assets go first so the new index.html is never live before the chunks it names.
 * The second pass excludes assets/ so its --delete leaves pruning to assetsToDelete.
 */
export function syncCommands({ distDirectory, bucket }: SyncTarget): string[][] {
  const assetsSync = [
    's3', 'sync', `${distDirectory}/assets`, `s3://${bucket}/assets`,
    '--cache-control', IMMUTABLE_CACHE_CONTROL,
  ]
  const everythingElseSync = [
    's3', 'sync', distDirectory, `s3://${bucket}`,
    '--exclude', 'assets/*',
    '--cache-control', NO_CACHE_CONTROL,
    '--delete',
  ]

  return [assetsSync, everythingElseSync]
}
