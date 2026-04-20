import { addMinutes, endOfDay, isWithinInterval, set, startOfDay } from "date-fns";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCalendarBusyRangesOrMock } from "@/modules/calendar-integration/calendar.service";
import type { TimeSlot } from "@/modules/shared/types";

function parseTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return { hours, minutes };
}

export async function getAvailableTimeSlots(args: {
  professionalId: string;
  serviceId: string;
  date: Date;
}): Promise<TimeSlot[]> {
  const [professional, serviceLink] = await Promise.all([
    prisma.professional.findUnique({
      where: { id: args.professionalId },
      include: {
        availabilityRules: {
          where: { isActive: true }
        },
        blockedTimes: {
          where: {
            startAt: { lte: endOfDay(args.date) },
            endAt: { gte: startOfDay(args.date) }
          }
        }
      }
    }),
    prisma.professionalService.findFirst({
      where: {
        professionalId: args.professionalId,
        serviceId: args.serviceId,
        isActive: true
      },
      include: { service: true }
    })
  ]);

  if (!professional || !serviceLink) {
    return [];
  }

  const rule = professional.availabilityRules.find(
    (entry) => entry.dayOfWeek === args.date.getDay()
  );

  if (!rule) {
    return [];
  }

  const startsAtRule = parseTime(rule.startTime);
  const endsAtRule = parseTime(rule.endTime);

  const dayStart = set(args.date, {
    hours: startsAtRule.hours,
    minutes: startsAtRule.minutes,
    seconds: 0,
    milliseconds: 0
  });
  const dayEnd = set(args.date, {
    hours: endsAtRule.hours,
    minutes: endsAtRule.minutes,
    seconds: 0,
    milliseconds: 0
  });

  const localAppointments = await prisma.appointment.findMany({
    where: {
      professionalId: args.professionalId,
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
      status: {
        notIn: [AppointmentStatus.CANCELLED_BY_PATIENT, AppointmentStatus.CANCELLED_BY_CLINIC]
      }
    },
    select: {
      startsAt: true,
      endsAt: true
    }
  });

  const externalBusyRanges = await getCalendarBusyRangesOrMock({
    professionalId: args.professionalId,
    startsAt: dayStart,
    endsAt: dayEnd
  });

  const occupiedRanges = [
    ...localAppointments,
    ...professional.blockedTimes.map((blockedTime) => ({
      startsAt: blockedTime.startAt,
      endsAt: blockedTime.endAt
    })),
    ...externalBusyRanges
  ];

  const slots: TimeSlot[] = [];
  const durationMinutes = serviceLink.service.durationMinutes;
  let cursor = dayStart;

  while (cursor < dayEnd) {
    const slotEnd = addMinutes(
      cursor,
      durationMinutes + professional.bufferBeforeMinutes + professional.bufferAfterMinutes
    );

    if (slotEnd > dayEnd) {
      break;
    }

    const collides = occupiedRanges.some((range) =>
      isWithinInterval(cursor, { start: range.startsAt, end: addMinutes(range.endsAt, -1) }) ||
      isWithinInterval(addMinutes(slotEnd, -1), { start: range.startsAt, end: addMinutes(range.endsAt, -1) }) ||
      (cursor <= range.startsAt && slotEnd >= range.endsAt)
    );

    slots.push({
      startsAt: cursor,
      endsAt: addMinutes(cursor, durationMinutes),
      isAvailable: !collides,
      reason: collides ? "Ocupado por un turno, un evento de calendario o un bloqueo horario." : undefined
    });

    cursor = addMinutes(cursor, rule.slotIntervalMinutes);
  }

  return slots;
}
