/** Shrink big phone photos so they upload quickly on slow connections. PDFs and small images are sent unchanged. */
export async function prepareImage(file: Blob): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size < 2_500_000) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
