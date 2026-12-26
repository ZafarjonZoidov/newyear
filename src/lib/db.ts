import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const VIDEOS_DIR = path.join(DATA_DIR, "videos");
const DB_FILE = path.join(DATA_DIR, "db.json");

export interface VideoRecord {
  id: string;
  name: string;
  size: string;
  filename: string;
  createdAt: string;
}

async function ensureDirs() {
  await fs.mkdir(VIDEOS_DIR, { recursive: true });
}

async function readDb(): Promise<VideoRecord[]> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    return JSON.parse(raw) as VideoRecord[];
  } catch {
    return [];
  }
}

async function writeDb(records: VideoRecord[]) {
  await fs.writeFile(DB_FILE, JSON.stringify(records, null, 2), "utf8");
}

export async function saveVideo(meta: { name: string; size: string }, buffer: Buffer): Promise<VideoRecord> {
  await ensureDirs();
  const id = crypto.randomUUID();
  const filename = `${id}.mp4`;
  await fs.writeFile(path.join(VIDEOS_DIR, filename), buffer);
  const record: VideoRecord = {
    id,
    name: meta.name,
    size: meta.size,
    filename,
    createdAt: new Date().toISOString(),
  };
  const records = await readDb();
  records.push(record);
  await writeDb(records);
  return record;
}

export async function getVideo(id: string): Promise<VideoRecord | null> {
  const records = await readDb();
  return records.find((r) => r.id === id) || null;
}

export function videoFilePath(filename: string) {
  return path.join(VIDEOS_DIR, filename);
}

