import 'dotenv/config';

import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { fromIni } from '@aws-sdk/credential-providers';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import path from 'path';
import os from 'os';

const s3Client = new S3Client({
  region: 'us-east-2',
  credentials: fromIni({ profile: 'parser' }),
});

const BUCKET_NAME = process.env.REPLAY_BUCKET_NAME;

export async function streamReplayToS3(
    s3Key: string,
    settings: object,
    stats: object,
    frames: object[],
): Promise<void> {
    const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
        Body: JSON.stringify({ settings, stats, frames }),
        ContentType: 'application/json',
    });

    await s3Client.send(command);
}

export const downloadReplayFromS3 = async (s3Key: string): Promise<string> => {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  });

  const response = await s3Client.send(command);

  if (!response.Body) {
    throw new Error(`S3 object has no body for key: ${s3Key}`);
  }

  const localPath = path.join(os.tmpdir(), path.basename(s3Key));
  const writeStream = createWriteStream(localPath);

  await pipeline(response.Body as NodeJS.ReadableStream, writeStream);

  return localPath;
};