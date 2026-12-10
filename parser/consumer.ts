import amqp, { Channel } from 'amqplib';
import { processGame } from './animationCache';
import {downloadReplayFromS3, streamReplayToS3} from './getFromS3';
import { SlippiGame } from '@slippi/slippi-js/node';
import { getGameSettings, getGameStats } from './parse';
import { unlink } from 'fs/promises';
import { processedKeyFor } from './s3Keys';

const QUEUE_NAME = 'replay_upload';
const PROCESSED_QUEUE = 'replay_processed';
const RABBITMQ_URL = 'amqp://localhost';

type ReplayUploadMessage = {
    replayId: string;
    s3Key: string;
};

export async function publishReplayProcessed(channel: Channel, message: object): Promise<void> {
    await channel.assertQueue(PROCESSED_QUEUE, { durable: true });
    channel.sendToQueue(PROCESSED_QUEUE, Buffer.from(JSON.stringify(message)), {
        persistent: true,
    });
}

const startConsumer = async () => {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });
    await channel.assertQueue(PROCESSED_QUEUE, { durable: true });

    channel.prefetch(1); // Process one message at a time

    console.log(`Waiting for messages in queue: ${QUEUE_NAME}`);

    channel.consume(QUEUE_NAME, async (msg) => {
        if (!msg) return;

        let localFilePath: string | undefined;
        let parsed: ReplayUploadMessage | undefined;

        try {
            const message: ReplayUploadMessage = JSON.parse(msg.content.toString());
            parsed = message;
            console.log(`Received message for replayId: ${message.replayId}, s3Key: ${message.s3Key}`);
            // fetch file from s3 get local file path and pass to processGame
            localFilePath = await downloadReplayFromS3(message.s3Key);
            const game = new SlippiGame(localFilePath);
            const gameSettings = getGameSettings(game);
            // Overall stats
            const gameStats = getGameStats(game);
            // call processGame with the file path
            const resolvedFrames = processGame(game);
            
            
            // Stream back to S3
            const processedS3Key = processedKeyFor(message.s3Key);
            await streamReplayToS3(processedS3Key, gameSettings, gameStats, resolvedFrames);
            // Push settings to queue
            // Build the players list for the message
            const metadata = game.getMetadata();
            const players = [];
            for (const player of gameSettings.players) {
                players.push({
                    playerIndex: player.playerIndex,
                    characterId: player.characterId,
                    displayName: player.displayName,
                });
            }

            // Push to replay_processed
            await publishReplayProcessed(channel, {
                replayId: message.replayId,
                status: 'complete',
                processedS3Key: processedS3Key,
                stageId: gameSettings.stageId,
                playedAt: metadata?.startAt,
                lastFrame: metadata?.lastFrame,
                players: players,
            });

            channel.ack(msg); // Acknowledge the message after processing
        } catch (error) {
            console.error('Error parsing message:', error);

            if (parsed) {
                try {
                    await publishReplayProcessed(channel, {
                        replayId: parsed.replayId,
                        status: 'failed'
                    })
                } catch (error) {
                    console.error('Could not publish failed status', error);
                }
            }
            channel.nack(msg, false, false); // Reject the message without requeueing
        
        } finally {
            if (localFilePath) {
                await unlink(localFilePath).catch(function () {}); // Delete temp file, ignoring any erros
            }
        }
    });
}

 startConsumer().catch((error) => {
        console.error('Error in consumer:', error);
        process.exit(1);
    });