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

/**
 * A live manifest naming the same files as the new build means the build it replaced is unknown:
 * a re-run after the new manifest was uploaded, or a merge that left the build unchanged.
 * Pruning then would delete the assets of the build that open tabs still use.
 */
export function assetsToDelete({ bucketAssets, previousManifest, newManifest }: PrunePlan): string[] {
  if (previousManifest === null) {
    return []
  }

  const previousFiles = filesNamedIn(previousManifest)
  const newFiles = filesNamedIn(newManifest)
  if (nameSameFiles(previousFiles, newFiles)) {
    return []
  }

  const keptAssets = new Set([...previousFiles, ...newFiles])

  return bucketAssets.filter((assetKey) => !keptAssets.has(assetKey))
}

function filesNamedIn(manifest: ViteManifest): Set<string> {
  return new Set(
    Object.values(manifest).flatMap((chunk) => [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]),
  )
}

function nameSameFiles(previousFiles: Set<string>, newFiles: Set<string>): boolean {
  return previousFiles.size === newFiles.size && [...previousFiles].every((file) => newFiles.has(file))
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
