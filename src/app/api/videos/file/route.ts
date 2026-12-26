import { NextRequest, NextResponse } from "next/server";
import { getVideo, videoFilePath } from "@/lib/db";
import { promises as fs } from "fs";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const record = await getVideo(id);
  if (!record) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const filePath = videoFilePath(record.filename);
  const stat = await fs.stat(filePath);
  const stream = (await import("fs")).createReadStream(filePath);
  return new NextResponse(stream as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
