import { describe, expect, it } from 'vitest'
import { assetsToDelete, syncCommands } from './deploy-plan.ts'

const newManifest = {
  'index.html': { file: 'assets/index-NEW.js', css: ['assets/index-NEW.css'] },
}

describe('assetsToDelete', () => {
  it('deletes nothing when the bucket has no previous manifest', () => {
    const bucketAssets = ['assets/index-HAND.js', 'assets/air-horn.mp3', 'assets/index-NEW.js']

    expect(assetsToDelete({ bucketAssets, previousManifest: null, newManifest })).toEqual([])
  })

  it('deletes the assets named in neither the previous nor the new manifest', () => {
    const previousManifest = {
      'index.html': { file: 'assets/index-OLD.js', css: ['assets/index-OLD.css'] },
    }
    const bucketAssets = [
      'assets/index-OLDER.js',
      'assets/index-OLD.js',
      'assets/index-OLD.css',
      'assets/index-NEW.js',
      'assets/index-NEW.css',
      'assets/air-horn.mp3',
    ]

    expect(assetsToDelete({ bucketAssets, previousManifest, newManifest })).toEqual([
      'assets/index-OLDER.js',
      'assets/air-horn.mp3',
    ])
  })

  it('keeps an asset named only in a chunk\'s assets list', () => {
    const previousManifest = {
      'index.html': { file: 'assets/index-OLD.js', assets: ['assets/felt-OLD.jpg'] },
    }
    const bucketAssets = ['assets/felt-OLD.jpg', 'assets/felt-OLDER.jpg']

    expect(assetsToDelete({ bucketAssets, previousManifest, newManifest })).toEqual([
      'assets/felt-OLDER.jpg',
    ])
  })
  it('deletes nothing when the live manifest names the same files as the new one, as on a re-run', () => {
    const liveManifest = {
      'index.html': { file: 'assets/index-NEW.js', css: ['assets/index-NEW.css'] },
    }
    const bucketAssets = ['assets/index-OLD.js', 'assets/index-NEW.js', 'assets/index-NEW.css']

    expect(assetsToDelete({ bucketAssets, previousManifest: liveManifest, newManifest })).toEqual([])
  })
})

describe('syncCommands', () => {
  const [assetsSync, everythingElseSync] = syncCommands({ distDirectory: 'dist', bucket: 'frontend-bucket' })

  it('uploads assets first, as immutable, without deleting any', () => {
    expect(assetsSync).toEqual([
      's3', 'sync', 'dist/assets', 's3://frontend-bucket/assets',
      '--cache-control', 'public, max-age=31536000, immutable',
    ])
  })

  it('uploads everything else as no-cache, deleting what the build dropped outside assets/', () => {
    expect(everythingElseSync).toEqual([
      's3', 'sync', 'dist', 's3://frontend-bucket',
      '--exclude', 'assets/*',
      '--cache-control', 'no-cache',
      '--delete',
    ])
  })
})
