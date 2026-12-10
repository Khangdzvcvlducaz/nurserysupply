export async function sourceToBlob(src: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) {
    throw new Error('Could not read image data.');
  }
  return res.blob();
}

export function triggerFileDownload(urlOrDataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = urlOrDataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function shareOrDownloadImage(
  src: string,
  filename: string,
  title: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  try {
    const blob = await sourceToBlob(src);
    const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    ) {
      await navigator.share({
        title,
        text: `${title} — Christmas Photobooth Strip`,
        files: [file],
      });
      return 'shared';
    }

    const blobUrl = URL.createObjectURL(blob);
    triggerFileDownload(blobUrl, filename);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    return 'downloaded';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    triggerFileDownload(src, filename);
    return 'downloaded';
  }
}
