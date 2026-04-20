import { env } from "@/config/env";
import type { JobPayload, JobQueueAdapter } from "./jobs.types";

class InMemoryJobQueueAdapter implements JobQueueAdapter {
  async enqueue<TPayload extends JobPayload>(jobName: string, payload: TPayload, runAt?: Date) {
    console.info("[in-memory-job]", JSON.stringify({ jobName, payload, runAt }));
  }
}

class BullMqJobQueueAdapter implements JobQueueAdapter {
  async enqueue<TPayload extends JobPayload>(_jobName: string, _payload: TPayload, _runAt?: Date) {
    throw new Error("BullMQ provider is not implemented yet.");
  }
}

export function getJobQueueAdapter(): JobQueueAdapter {
  return env.JOBS_PROVIDER === "bullmq" ? new BullMqJobQueueAdapter() : new InMemoryJobQueueAdapter();
}
