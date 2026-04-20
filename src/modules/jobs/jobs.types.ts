export type JobPayload = Record<string, unknown>;

export interface JobQueueAdapter {
  enqueue<TPayload extends JobPayload>(jobName: string, payload: TPayload, runAt?: Date): Promise<void>;
}
