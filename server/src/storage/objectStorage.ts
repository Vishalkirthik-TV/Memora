import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config.js';

export type PhotoKind = 'Person' | 'Memory' | 'Portrait';

const maximumPhotoSize = 8 * 1024 * 1024;
const allowedContentTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

let client: S3Client | undefined;

export class PhotoStorageError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'PhotoStorageError';
  }
}

export function isPhotoStorageConfigured() {
  return Boolean(config.objectStorage);
}

function getClient() {
  if (!config.objectStorage) {
    throw new PhotoStorageError('Neon Object Storage is not configured on the server.', 503);
  }
  client ??= new S3Client({
    region: config.objectStorage.region,
    endpoint: config.objectStorage.endpoint,
    credentials: {
      accessKeyId: config.objectStorage.accessKeyId,
      secretAccessKey: config.objectStorage.secretAccessKey,
    },
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  return { client, bucket: config.objectStorage.bucketName };
}

export function photoObjectKey(userId: string, kind: PhotoKind, clientId: string) {
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(clientId)) {
    throw new PhotoStorageError('This photo has an invalid record identifier.', 400);
  }
  return `users/${userId}/${kind.toLowerCase()}/${clientId}`;
}

export function validatePhoto(contentType: string, body: Buffer) {
  if (!allowedContentTypes.has(contentType)) {
    throw new PhotoStorageError('Choose a JPEG, PNG, or WebP photo.', 415);
  }
  if (!body.length || body.length > maximumPhotoSize) {
    throw new PhotoStorageError('Photos must be 8 MB or smaller.', 413);
  }

  const isJpeg = contentType === 'image/jpeg' &&
    body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
  const isPng = contentType === 'image/png' &&
    body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp = contentType === 'image/webp' &&
    body.toString('ascii', 0, 4) === 'RIFF' && body.toString('ascii', 8, 12) === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) {
    throw new PhotoStorageError('The selected file is not a supported image.', 415);
  }
}

export async function uploadPhoto(
  userId: string,
  kind: PhotoKind,
  clientId: string,
  contentType: string,
  body: Buffer,
) {
  validatePhoto(contentType, body);
  const { client: s3, bucket } = getClient();
  const key = photoObjectKey(userId, kind, clientId);
  await s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    ContentLength: body.length,
    CacheControl: 'private, no-store',
  }));
  return key;
}

export async function assertPhotoExists(key: string) {
  const { client: s3, bucket } = getClient();
  await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
}

export async function createPhotoUrl(key: string) {
  const { client: s3, bucket } = getClient();
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 900 });
}

export async function deletePhoto(key: string) {
  const { client: s3, bucket } = getClient();
  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function attachPhotoUrls<T extends { photoKey: string | null }>(records: T[]) {
  return Promise.all(records.map(async ({ photoKey, ...record }) => ({
    ...record,
    photoUrl: photoKey ? await createPhotoUrl(photoKey) : null,
  })));
}
