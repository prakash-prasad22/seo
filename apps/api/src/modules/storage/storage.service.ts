import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { env } from '../../config/env';

/** Thin S3-compatible storage adapter (AWS S3, Cloudflare R2, MinIO, SeaweedFS). */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client = this.makeClient(env.S3_ENDPOINT);
  /** Separate client for presigning so URLs use the browser-reachable host. */
  private readonly presignClient = this.makeClient(env.S3_PUBLIC_ENDPOINT ?? env.S3_ENDPOINT);

  readonly publicBucket = env.S3_PUBLIC_BUCKET;
  readonly privateBucket = env.S3_PRIVATE_BUCKET;

  private makeClient(endpoint?: string) {
    return new S3Client({
      region: env.S3_REGION,
      endpoint,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      requestHandler: { requestTimeout: 30_000 } as never,
      maxAttempts: 3,
    });
  }

  async onModuleInit() {
    if (!env.S3_AUTO_CREATE_BUCKETS) return;
    for (const bucket of [this.publicBucket, this.privateBucket]) {
      try {
        await this.client.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch {
        try {
          await this.client.send(new CreateBucketCommand({ Bucket: bucket }));
          this.logger.log(`Created bucket ${bucket}`);
          if (bucket === this.publicBucket) {
            const policy = {
              Version: '2012-10-17',
              Statement: [{ Effect: 'Allow', Principal: '*', Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${bucket}/*`] }],
            };
            await this.client.send(new PutBucketPolicyCommand({ Bucket: bucket, Policy: JSON.stringify(policy) })).catch((e) =>
              this.logger.warn(`Could not set public policy on ${bucket}: ${(e as Error).message}`),
            );
          }
        } catch (e) {
          this.logger.warn(`Storage bucket ${bucket} unavailable: ${(e as Error).message}`);
        }
      }
    }
  }

  async put(bucket: string, key: string, body: Buffer, contentType: string, cacheControl?: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: cacheControl }),
    );
  }

  async remove(bucket: string, key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  publicUrl(key: string) {
    return `${env.S3_PUBLIC_BASE_URL.replace(/\/$/, '')}/${key}`;
  }

  /** Short-lived download URL for private files (issued only after authorization). */
  async signedDownloadUrl(bucket: string, key: string, filename: string, expiresIn = 300) {
    const safeName = filename.replace(/[^\w.\- ]+/g, '_');
    return getSignedUrl(
      this.presignClient,
      new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: `attachment; filename="${safeName}"` }),
      { expiresIn },
    );
  }

  async health(): Promise<{ ok: boolean; message?: string }> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.privateBucket }));
      return { ok: true };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
}
