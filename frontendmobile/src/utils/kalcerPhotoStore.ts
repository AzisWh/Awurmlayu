import { Directory, File, Paths } from 'expo-file-system';

const KALCER_DIR_NAME = 'kalcer-photos';

function getKalcerDir(): Directory {
  return new Directory(Paths.document, KALCER_DIR_NAME);
}

function isPhotoForActivity(fileName: string, activityId: number): boolean {
  const prefix = `activity-${activityId}-`;
  const exact = `activity-${activityId}.jpg`;
  return fileName === exact || (fileName.startsWith(prefix) && fileName.endsWith('.jpg'));
}

function listActivityPhotos(activityId: number): File[] {
  try {
    const dir = getKalcerDir();
    if (!dir.exists) {
      return [];
    }
    const entries = dir.list();
    const matches: File[] = [];
    for (const entry of entries) {
      if (entry instanceof File && isPhotoForActivity(entry.name, activityId)) {
        matches.push(entry);
      }
    }
    // Sort lexicographically so newest timestamped filename is last
    matches.sort((a, b) => a.name.localeCompare(b.name));
    return matches;
  } catch (err) {
    console.warn('[KalcerPhotoStore] Failed listing saved photos:', err);
    return [];
  }
}

/**
 * Saves a compressed Kalcer outfit photo persistently for an activity,
 * and deletes any previous saved photo for that same activity.
 */
export async function saveKalcerPhotoForActivity(
  activityId: number,
  sourceUri: string,
): Promise<string> {
  const normalizedSource = sourceUri.startsWith('/') ? `file://${sourceUri}` : sourceUri;
  try {
    const dir = getKalcerDir();
    if (!dir.exists) {
      dir.create({ idempotent: true, intermediates: true });
    }

    const previousPhotos = listActivityPhotos(activityId);
    const destName = `activity-${activityId}-${Date.now()}.jpg`;
    const destFile = new File(dir, destName);
    const sourceFile = new File(normalizedSource);

    await sourceFile.copy(destFile);

    // Delete every previous saved photo for this activity so only the newest remains
    for (const prev of previousPhotos) {
      if (prev.uri !== destFile.uri) {
        try {
          if (prev.exists) {
            prev.delete();
          }
        } catch (delErr) {
          console.warn('[KalcerPhotoStore] Could not delete previous photo:', prev.uri, delErr);
        }
      }
    }

    // Best-effort cleanup of the temporary compressed file if it lives in cache
    try {
      const cacheUri = Paths.cache.uri;
      if (
        cacheUri &&
        sourceFile.uri.startsWith(cacheUri) &&
        sourceFile.uri !== destFile.uri &&
        sourceFile.exists
      ) {
        sourceFile.delete();
      }
    } catch {
      // Ignore temp cache cleanup failure
    }

    return destFile.uri;
  } catch (err) {
    console.warn('[KalcerPhotoStore] Falling back to original URI:', err);
    return normalizedSource;
  }
}

/**
 * Returns the latest persisted local outfit photo URI for an activity, or null if none exists.
 */
export function getSavedKalcerPhotoUri(activityId: number): string | null {
  const matches = listActivityPhotos(activityId);
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    if (matches[i].exists) {
      return matches[i].uri;
    }
  }
  return null;
}

/**
 * Removes all persisted local outfit photos associated with an activity (e.g. when deleting a run).
 */
export function deleteKalcerPhotosForActivity(activityId: number): void {
  const matches = listActivityPhotos(activityId);
  for (const file of matches) {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch (err) {
      console.warn('[KalcerPhotoStore] Failed deleting photo:', file.uri, err);
    }
  }
}
