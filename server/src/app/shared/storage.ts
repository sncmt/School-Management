import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomBytes } from "crypto";
import httpStatus from "http-status";
import config from "../config";
import { AppError } from "../errorHandler/AppError";

/*
 * File storage on Cloudflare R2 (S3-compatible: moving to S3, B2 or MinIO is a config
 * change). Two buckets:
 * - the private one (R2_BUCKET): the database keeps each file's key, and readers get a
 *   short-lived signed link. Student photos, homework, receipts...
 * - the public one (R2_PUBLIC_BUCKET, served at R2_PUBLIC_URL, e.g. https://cdn.sncmt.com):
 *   what the school website shows anyway (logo, homepage photos, teacher photos, public
 *   notices' files). Its keys start with "public/" and get a permanent, cacheable link.
 * Without the public bucket set, every file goes to the private one as before.
 * Keys are laid out per school:
 *   public/schools/{schoolId}/logo-{random}.webp
 *   schools/{schoolId}/students/{studentId}/photo-{random}.webp
 */

const { accountId, accessKeyId, secretAccessKey, bucket, publicBucket, publicUrl } = config.r2;

export const storageConfigured = !!(accountId && accessKeyId && secretAccessKey && bucket);
export const publicStorageConfigured = storageConfigured && !!publicBucket && !!publicUrl;

const PUBLIC_PREFIX = "public/";

let client: S3Client | null = null;

const getClient = () => {
  if (!storageConfigured) {
    throw new AppError("File storage isn't set up yet. Add the R2 settings to the server", httpStatus.SERVICE_UNAVAILABLE);
  }
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
  });
  return client;
};

// a file stored before R2 (or set by hand) may be a full URL: pass it through as it is
const isUrl = (value: string) => /^https?:\/\//i.test(value);

/** Whether a stored key is in the public bucket. */
export const isPublicKey = (key: string) => key.startsWith(PUBLIC_PREFIX);

const bucketOf = (key: string) => (isPublicKey(key) ? publicBucket! : bucket!);

/*
 * A new key: a fresh random part per upload, so a replaced file never reuses an old link.
 * public: for the public bucket (when it is set up; otherwise the private one).
 */
export const fileKey = (folder: string, name: string, extension: string, options: { public?: boolean } = {}) =>
  `${options.public && publicStorageConfigured ? PUBLIC_PREFIX : ""}${folder}/${name}-${randomBytes(6).toString("hex")}.${extension}`;

export const putFile = async (key: string, body: Buffer, contentType: string) => {
  await getClient().send(
    new PutObjectCommand({
      Bucket: bucketOf(key),
      Key: key,
      Body: body,
      ContentType: contentType,
      // a key never changes content, so it can be cached for good (by anyone, when public)
      CacheControl: `${isPublicKey(key) ? "public" : "private"}, max-age=31536000, immutable`,
    }),
  );
};

/** Best effort: a file left behind costs a little storage, never a failed request. */
export const deleteFile = async (key: string | null | undefined) => {
  if (!key || isUrl(key) || !storageConfigured) return;
  try {
    await getClient().send(new DeleteObjectCommand({ Bucket: bucketOf(key), Key: key }));
  } catch (error) {
    console.error(`Could not delete ${key} from storage:`, (error as Error).message);
  }
};

/*
 * A file copied to the public bucket or back (a notice made public or private; website images
 * moved over), under the key of its new place, keeping its content type. Returns the key to
 * store; the same key when the file is already where it should be (or the public bucket isn't
 * set up). The old copy stays: delete it (deleteFile) once the new key is saved, so a record
 * never points at a file that is gone.
 */
export const copyToPlace = async (key: string, toPublic: boolean) => {
  if (isUrl(key) || !storageConfigured || isPublicKey(key) === toPublic) return key;
  if (toPublic && !publicStorageConfigured) return key;
  const next = toPublic ? `${PUBLIC_PREFIX}${key}` : key.slice(PUBLIC_PREFIX.length);
  const head = await getClient().send(new HeadObjectCommand({ Bucket: bucketOf(key), Key: key }));
  await getClient().send(
    new CopyObjectCommand({
      Bucket: bucketOf(next),
      Key: next,
      CopySource: `${bucketOf(key)}/${key.split("/").map(encodeURIComponent).join("/")}`,
      // new cache rules for its new place, so the metadata is written again: keep the type
      MetadataDirective: "REPLACE",
      ContentType: head.ContentType,
      CacheControl: `${toPublic ? "public" : "private"}, max-age=31536000, immutable`,
    }),
  );
  return next;
};

const HOUR_MS = 3_600_000;

/*
 * A link to read a file, or null. A public file's link is permanent (the CDN address). A
 * private one is signed as of the start of the current hour and lasts two, so the same file
 * gets the same link for the whole hour: browsers (and Next's cache) can keep it, and it
 * always has at least an hour left.
 */
export const fileUrl = async (key: string | null | undefined) => {
  if (!key) return null;
  if (isUrl(key)) return key;
  if (isPublicKey(key)) return publicUrl ? `${publicUrl}/${key}` : null;
  if (!storageConfigured) return null;

  const signingDate = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
  return getSignedUrl(getClient(), new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn: 2 * 3600,
    signingDate,
  });
};

/** The same record with the named file fields turned from keys into signed links. */
export const withFileUrls = async <T extends object, K extends keyof T>(record: T, fields: K[]) => {
  const urls = await Promise.all(fields.map((field) => fileUrl(record[field] as string | null | undefined)));
  return { ...record, ...Object.fromEntries(fields.map((field, i) => [field, urls[i]])) } as T;
};
