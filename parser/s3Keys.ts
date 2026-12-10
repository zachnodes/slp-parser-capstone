// Where the processed JSON for a replay goes in S3:
// replays/<userId>/<replayId>.slp  ->  processed/<userId>/<replayId>.json
export function processedKeyFor(s3Key: string): string {
  return s3Key.replace('replays/', 'processed/').replace('.slp', '.json');
}
