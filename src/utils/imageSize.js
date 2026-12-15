export const formatImageSize = (value) => {
  if (value === null || value === undefined || value === "") {
    return "Not recorded";
  }
  const bytes = Number(value);
  if (!Number.isSafeInteger(bytes) || bytes < 0) return "Not recorded";
  const exactBytes = `${bytes.toLocaleString()} B`;
  if (bytes < 1024) return exactBytes;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB (${exactBytes})`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB (${exactBytes})`;
};

export const sumImageSizes = (images, key) =>
  images.reduce((total, image) => {
    if (
      image?.[key] === null ||
      image?.[key] === undefined ||
      image?.[key] === ""
    ) {
      return total;
    }
    const bytes = Number(image?.[key]);
    return Number.isFinite(bytes) && bytes >= 0 ? total + bytes : total;
  }, 0);
