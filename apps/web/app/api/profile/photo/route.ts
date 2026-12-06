import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { getProfilePhoto, setProfilePhoto, winPhotoFormat } from "#domain";
import { log } from "#log";
import { downloadAttachment, uploadAttachment } from "#services";
import { readPhotoUpload } from "../../photo-upload";
import { privateHeaders, profileError, profileNotFound, profileRequest } from "../request";

const STORAGE_TIMEOUT_MS = 15_000;

function missingPhoto() {
  return profileError(404, "NOT_FOUND", "Profile picture not found.");
}

function storageError(err: unknown) {
  log.error({ err, route: "/api/profile/photo" }, "Profile picture storage unavailable");
  return profileError(503, "STORAGE_UNAVAILABLE", "Photo storage is temporarily unavailable.");
}

export function GET(request: Request) {
  return profileRequest(request, async (userId) => {
    const user = await getProfilePhoto(userId);
    if (!user?.profilePhotoBlobKey) return missingPhoto();

    let photo;
    try {
      photo = await downloadAttachment(user.profilePhotoBlobKey, AbortSignal.timeout(STORAGE_TIMEOUT_MS));
    } catch (err) {
      return storageError(err);
    }
    if (!photo) return missingPhoto();
    return new Response(photo.data, { headers: {
      ...privateHeaders,
      "Content-Type": photo.contentType,
      "X-Content-Type-Options": "nosniff",
    } });
  });
}

export function PUT(request: Request) {
  return profileRequest(request, async (userId) => {
    const photo = await readPhotoUpload(request);
    if (!photo.data) return profileError(400, "INVALID_PHOTO", photo.error);
    const format = winPhotoFormat(photo.data);
    if (!format || format.extension === "webp" || format.contentType !== photo.mime) {
      return profileError(400, "INVALID_PHOTO", "Choose a JPEG or PNG picture.");
    }
    try {
      // Read the pixels before replacing the saved picture. Metadata alone accepts truncated files.
      await sharp(Buffer.from(photo.data), { limitInputPixels: 64_000_000 })
        .resize(1, 1).raw().toBuffer();
    } catch {
      return profileError(400, "INVALID_PHOTO", "Choose a readable JPEG or PNG picture up to 64 megapixels.");
    }
    if (!await getProfilePhoto(userId)) return profileNotFound();

    let key: string;
    try {
      key = await uploadAttachment(`profile-${userId}`, `${randomUUID()}.${format.extension}`,
        format.contentType, photo.data, AbortSignal.timeout(STORAGE_TIMEOUT_MS));
    } catch (err) {
      return storageError(err);
    }
    if (!await setProfilePhoto(userId, key)) return profileNotFound();
    return new Response(null, { status: 204, headers: privateHeaders });
  });
}

export function DELETE(request: Request) {
  return profileRequest(request, async (userId) => {
    if (!await setProfilePhoto(userId, null)) return profileNotFound();
    return new Response(null, { status: 204, headers: privateHeaders });
  });
}
