import { NextRequest, NextResponse } from "next/server";
import { saveVideo, getVideo } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("video");
    const name = String(form.get("name") || "").trim();
    const size = String(form.get("size") || "9_16");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No video file" }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: "No name" }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const record = await saveVideo({ name, size }, buf);
    return NextResponse.json({ id: record.id, name: record.name, size: record.size });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const record = await getVideo(id);
  if (!record) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: record.id,
    name: record.name,
    size: record.size,
    videoUrl: `/api/videos/file?id=${record.id}`,
    createdAt: record.createdAt,
  });
}
