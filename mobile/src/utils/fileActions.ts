import { Directory, File, Paths } from 'expo-file-system';
import { Linking, Share } from 'react-native';

/**
 * Downloads a remote attachment to local cache (for verification) and opens Android Share / Save sheet,
 * falling back to Sharing the URL directly or opening in external browser.
 */
export async function shareOrDownloadAttachment(
  url?: string | null,
  name = 'OverThink-Attachment'
): Promise<boolean> {
  if (!url) return false;
  const cleanUrl = String(url).trim();
  if (!cleanUrl) return false;

  try {
    const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'attachment';
    const destDir = new Directory(Paths.cache, 'overthink-downloads');
    if (!destDir.exists) {
      destDir.create({ intermediates: true, idempotent: true });
    }
    const targetFile = new File(destDir, safeName);
    await File.downloadFileAsync(cleanUrl, targetFile, { idempotent: true }).catch(() => null);

    await Share.share({
      title: name,
      message: cleanUrl.startsWith('http') ? `${name}\n${cleanUrl}` : name,
      url: targetFile.exists ? targetFile.uri : cleanUrl,
    });
    return true;
  } catch {
    try {
      await Linking.openURL(cleanUrl);
      return true;
    } catch {
      return false;
    }
  }
}
