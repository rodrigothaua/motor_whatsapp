import { Queue } from "bullmq";
import { redisConnection } from "../lib/redis.js";

export const DISPATCH_QUEUE_NAME = "whatsapp-dispatch";

export interface DispatchJobData {
  attendanceId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  daysSinceAttended: number;
  messageTemplate: string;
}

export const dispatchQueue = new Queue<DispatchJobData>(DISPATCH_QUEUE_NAME, {
  connection: redisConnection,
});
