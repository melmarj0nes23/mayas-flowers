import { writeAuditLog } from '../../lib/audit';
import { requireAdminRole } from '../../lib/auth';
import {
  jsonError,
  jsonOk,
  newId,
  requireDb,
  type PagesFunction,
} from '../../lib/cloudflare';

const MAX_UPLOAD_BYTES = 250_000;
const MAX_MULTIPART_BODY_BYTES = 340_000;
const DEFAULT_R2_PUBLIC_BASE_URL = 'https://cdn.mayas-flowers.cc';

interface DetectedImageType {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: 'jpg' | 'png' | 'webp';
}

function detectImageMagicBytes(bytes: Uint8Array): DetectedImageType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { contentType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { contentType: 'image/png', ext: 'png' };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { contentType: 'image/webp', ext: 'webp' };
  }

  return null;
}

function isUploadedFile(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    'arrayBuffer' in value &&
    typeof (value as File).arrayBuffer === 'function'
  );
}

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const { principal, error } = await requireAdminRole(context, db, [
    'super_admin',
    'admin',
    'staff',
  ]);
  if (error) return error;

  const bucket = context.env.R2_BUCKET;
  if (!bucket || typeof bucket.put !== 'function') {
    return jsonError(
      'Cloudflare R2 binding R2_BUCKET is not configured on Pages Functions.',
      503,
      'R2_MISSING'
    );
  }

  const reqContentType = context.request.headers.get('Content-Type') ?? '';
  if (!reqContentType.toLowerCase().includes('multipart/form-data')) {
    return jsonError('Multipart form-data upload is required.', 400, 'INVALID_CONTENT_TYPE');
  }

  const contentLengthHeader = context.request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const parsedLen = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(parsedLen) && parsedLen > MAX_MULTIPART_BODY_BYTES) {
      return jsonError(
        'Uploaded image exceeds the strict 250 KB maximum limit.',
        413,
        'FILE_TOO_LARGE'
      );
    }
  }

  let formData: FormData;
  try {
    formData = await context.request.formData();
  } catch {
    return jsonError('Unable to read uploaded multipart form data.', 400, 'INVALID_FORM_DATA');
  }

  const rawFile = formData.get('file');
  if (!isUploadedFile(rawFile)) {
    return jsonError('An image file field named "file" is required.', 400, 'FILE_MISSING');
  }

  const buffer = await rawFile.arrayBuffer();
  if (buffer.byteLength === 0) {
    return jsonError('Uploaded image file is empty.', 400, 'EMPTY_FILE');
  }

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    return jsonError(
      `Image file is ${(buffer.byteLength / 1000).toFixed(1)} KB, which exceeds the strict 250 KB limit.`,
      413,
      'FILE_TOO_LARGE'
    );
  }

  const detected = detectImageMagicBytes(new Uint8Array(buffer));
  if (!detected) {
    return jsonError(
      'Unsupported image format. Only optimized JPEG, PNG, or WebP images are permitted.',
      400,
      'UNSUPPORTED_IMAGE_TYPE'
    );
  }

  const rawFolder = formData.get('folder');
  const folder = rawFolder === 'landing' ? 'landing' : 'products';

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const key = `${folder}/${year}/${month}/${newId()}.${detected.ext}`;

  await bucket.put(key, buffer, {
    httpMetadata: {
      contentType: detected.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      uploadedBy: principal.email,
      sizeBytes: String(buffer.byteLength),
    },
  });

  const publicBase = (
    context.env.R2_PUBLIC_BASE_URL || DEFAULT_R2_PUBLIC_BASE_URL
  )
    .trim()
    .replace(/\/+$/, '');
  const url = `${publicBase}/${key}`;

  await writeAuditLog(db, {
    action:
      folder === 'landing' ? 'landing_image_uploaded' : 'product_image_uploaded',
    entityType: 'r2_object',
    entityId: key,
    summary: `Uploaded optimized ${folder === 'landing' ? 'landing section' : 'arrangement'} photo (${Math.round(buffer.byteLength / 1024)} KB) by ${principal.email}.`,
  });

  return jsonOk(
    {
      url,
      key,
      sizeBytes: buffer.byteLength,
      contentType: detected.contentType,
    },
    201
  );
};
