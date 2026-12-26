export function buildVideoUrl(name: string, size: string) {
  const params = new URLSearchParams();
  params.set("ism", name);
  params.set("size", size);
  return `/video?${params.toString()}`;
}

export function parseName(raw: string | null): string {
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}
