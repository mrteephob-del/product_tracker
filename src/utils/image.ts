/**
 * Compresses an image File or Data URL into a compact JPEG data URL suitable
 * for LocalStorage thumbnails (default max 480px, quality 0.78 -> ~20-45KB).
 */
export function compressImageToDataUrl(
  source: File | string,
  maxDimension = 480,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const loadSrc = (dataUrl: string) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      img.src = dataUrl;
    };

    if (typeof source === 'string') {
      loadSrc(source);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => loadSrc(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(source);
  });
}
