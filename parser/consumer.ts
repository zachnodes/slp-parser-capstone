import amqp from 'amqplib';
import { processGame } from './animationCache';
import {downloadReplayFromS3} from './getFromS3';

type ReplayUploadMessage = {
    replayId: string;
    s3Key: string;
};

const QUEUE_NAME = 'replay_upload';
const RABBITMQ_URL = 'amqp://localhost';

const startConsumer = async () => {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertQueue(QUEUE_NAME, { durable: true });

    channel.prefetch(1); // Process one message at a time

    console.log(`Waiting for messages in queue: ${QUEUE_NAME}`);

    channel.consume(QUEUE_NAME, async (msg) => {
        if (!msg) return;

        let localFilePath: string | undefined;

        try {
            const parsed: ReplayUploadMessage = JSON.parse(msg.content.toString());
            console.log(`Received message for replayId: ${parsed.replayId}, s3Key: ${parsed.s3Key}`);
            // fetch file from s3 get local file path and pass to processGame
            localFilePath = await downloadReplayFromS3(parsed.s3Key);
            // call processGame with the file path
            const resolvedFrames = processGame(localFilePath);
            console.log(resolvedFrames);
            // write to db


            channel.ack(msg); // Acknowledge the message after processing
        } catch (error) {
            console.error('Error parsing message:', error);
            channel.nack(msg, false, false); // Reject the message without requeueing
        }
    });
}

 startConsumer().catch((error) => {
        console.error('Error in consumer:', error);
        process.exit(1);
    });