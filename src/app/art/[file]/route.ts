import { readFile } from "node:fs/promises";

import { artPath } from "@/lib/art-storage";

const EXT_TYPE: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const name = file.split("/")[0];
  if (!name || !name.match(/^[a-f0-9-]+\.(png|jpg|webp)$/)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const data = await readFile(artPath(name));
    const ext = "." + name.split(".").pop();
    return new Response(new Uint8Array(data), {
      headers: { "content-type": EXT_TYPE[ext] ?? "application/octet-stream" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}