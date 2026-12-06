import { MAX_WIN_PHOTO_BYTES, WinPhoto } from "#domain";

const MAX_MULTIPART_BYTES = MAX_WIN_PHOTO_BYTES + 64 * 1024;

export async function readPhotoUpload(request: Request) {
  const contentType = request.headers.get("content-type");
  if (!request.body || !contentType?.toLowerCase().startsWith("multipart/form-data;")) {
    return { error: "Select one photo to upload." };
  }

  let bytes = 0;
  const body = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > MAX_MULTIPART_BYTES) throw new Error("Photo request too large");
      controller.enqueue(chunk);
    },
  }));

  let form: FormData;
  try {
    form = await new Response(body, { headers: { "Content-Type": contentType } }).formData();
  } catch {
    return { error: bytes > MAX_MULTIPART_BYTES
      ? "Choose a photo up to 5 MiB."
      : "Select one photo to upload." };
  }

  const fields = Array.from(form.entries());
  const parsed = WinPhoto.safeParse(fields.length === 1 && fields[0][0] === "photo" ? fields[0][1] : null);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return { data: await parsed.data.arrayBuffer(), mime: parsed.data.type };
}
