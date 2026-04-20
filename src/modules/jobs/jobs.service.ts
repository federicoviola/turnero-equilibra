import { getJobQueueAdapter } from "./jobs.providers";

export async function scheduleReminderJob(args: {
  appointmentId: string;
  reminderType: "24h" | "same_day";
  runAt: Date;
}) {
  const adapter = getJobQueueAdapter();

  await adapter.enqueue(
    "appointment.reminder",
    {
      appointmentId: args.appointmentId,
      reminderType: args.reminderType
    },
    args.runAt
  );
}
