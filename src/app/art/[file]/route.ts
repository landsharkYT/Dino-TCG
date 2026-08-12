import { readArt } from "@/lib/art-storage";

const EXT_TYPE: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const name = file.split("/")[0];
  if (!name || !name.match(/^[a-f0-9-]+\.(png|jpg|webp)$/)) {
    return new Response("Not found", { status: 404 });
  }
  const data = await readArt(name);
  if (!data) {
    return new Response("Not found", { status: 404 });
  }
  const ext = "." + name.split(".").pop();
  return new Response(new Uint8Array(data), {
    headers: { "content-type": EXT_TYPE[ext] ?? "application/octet-stream" },
  });
}