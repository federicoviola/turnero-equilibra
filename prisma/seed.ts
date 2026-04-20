import { PrismaClient, AppointmentStatus, AuditActorType, CalendarConnectionStatus, CalendarProvider, NotificationChannel, NotificationRecipientType, NotificationStatus, NotificationType, PaymentProvider, PaymentStatus, UserRole } from "@prisma/client";
import { addDays, setHours, setMinutes } from "date-fns";

const prisma = new PrismaClient();

async function main() {
  const serviceDefinitions = [
    {
      slug: "osteopathy",
      name: "Osteopatía",
      description: "Sesión de terapia manual orientada a movilidad y alivio del dolor.",
      durationMinutes: 60,
      priceInCents: 320000
    },
    {
      slug: "kinesiology",
      name: "Kinesiología",
      description: "Turno de rehabilitación, movimiento y recuperación funcional.",
      durationMinutes: 45,
      priceInCents: 260000
    },
    {
      slug: "vestibular",
      name: "Vestibular",
      description: "Evaluación y tratamiento de síntomas vestibulares y equilibrio.",
      durationMinutes: 45,
      priceInCents: 280000
    },
    {
      slug: "dermatofunctional",
      name: "Dermatofuncional",
      description: "Atención orientada a recuperación tisular, estética funcional y bienestar integral.",
      durationMinutes: 60,
      priceInCents: 300000
    },
    {
      slug: "general-and-family-medicine",
      name: "Medicina general y de Familia",
      description: "Consulta médica integral para atención primaria y seguimiento clínico.",
      durationMinutes: 40,
      priceInCents: 350000
    }
  ];

  const services = await Promise.all(
    serviceDefinitions.map((serviceDefinition) =>
      prisma.service.upsert({
        where: { slug: serviceDefinition.slug },
        update: {
          name: serviceDefinition.name,
          description: serviceDefinition.description,
          durationMinutes: serviceDefinition.durationMinutes,
          priceInCents: serviceDefinition.priceInCents,
          isActive: true
        },
        create: serviceDefinition
      })
    )
  );

  await prisma.service.updateMany({
    where: {
      slug: {
        notIn: serviceDefinitions.map((service) => service.slug)
      }
    },
    data: {
      isActive: false
    }
  });

  const professionals = [
    {
      slug: "florencia",
      firstName: "Florencia",
      lastName: "Equilibra",
      displayName: "Florencia",
      specialty: "Osteopatía",
      whatsappPhone: "+5493425000001",
      email: "florencia@equilibra.app",
      serviceSlugs: ["osteopathy"]
    },
    {
      slug: "agustina-acosta",
      firstName: "Agustina",
      lastName: "Acosta",
      displayName: "Agustina Acosta",
      specialty: "Vestibular",
      whatsappPhone: "+5493425000002",
      email: "agustina.acosta@equilibra.app",
      serviceSlugs: ["vestibular"]
    },
    {
      slug: "agustina-pereyra",
      firstName: "Agustina",
      lastName: "Pereyra",
      displayName: "Agustina Pereyra",
      specialty: "Kinesiología",
      whatsappPhone: "+5493425000003",
      email: "agustina.pereyra@equilibra.app",
      serviceSlugs: ["kinesiology", "dermatofunctional"]
    },
    {
      slug: "leonardo",
      firstName: "Leonardo",
      lastName: "Equilibra",
      displayName: "Leonardo",
      specialty: "Medicina general y de Familia",
      whatsappPhone: "+5493425000004",
      email: "leonardo@equilibra.app",
      serviceSlugs: ["general-and-family-medicine"]
    }
  ];

  for (const professionalData of professionals) {
    const { serviceSlugs, ...professionalValues } = professionalData;

    const user = await prisma.user.upsert({
      where: { email: professionalValues.email },
      update: {},
      create: {
        email: professionalValues.email,
        role: UserRole.PROFESSIONAL
      }
    });

    const professional = await prisma.professional.upsert({
      where: { slug: professionalValues.slug },
      update: {
        firstName: professionalValues.firstName,
        lastName: professionalValues.lastName,
        displayName: professionalValues.displayName,
        specialty: professionalValues.specialty,
        email: professionalValues.email,
        whatsappPhone: professionalValues.whatsappPhone,
        userId: user.id
      },
      create: {
        ...professionalValues,
        userId: user.id
      }
    });

    for (const serviceSlug of serviceSlugs) {
      const service = services.find((entry) => entry.slug === serviceSlug);
      if (!service) {
        continue;
      }

      await prisma.professionalService.upsert({
        where: {
          professionalId_serviceId: {
            professionalId: professional.id,
            serviceId: service.id
          }
        },
        update: {},
        create: {
          professionalId: professional.id,
          serviceId: service.id
        }
      });
    }

    for (const dayOfWeek of [1, 2, 3, 4, 5]) {
      await prisma.availabilityRule.upsert({
        where: {
          id: `${professional.slug}-${dayOfWeek}`
        },
        update: {
          startTime: "09:00",
          endTime: "17:00"
        },
        create: {
          id: `${professional.slug}-${dayOfWeek}`,
          professionalId: professional.id,
          dayOfWeek,
          startTime: "09:00",
          endTime: "17:00",
          slotIntervalMinutes: 30
        }
      });
    }

    await prisma.calendarConnection.upsert({
      where: {
        professionalId_provider: {
          professionalId: professional.id,
          provider: CalendarProvider.GOOGLE
        }
      },
      update: {
        status: CalendarConnectionStatus.NOT_CONNECTED
      },
      create: {
        professionalId: professional.id,
        provider: CalendarProvider.GOOGLE,
        status: CalendarConnectionStatus.NOT_CONNECTED
      }
    });
  }

  await prisma.user.upsert({
    where: { email: "admin@equilibra.app" },
    update: {},
    create: {
      email: "admin@equilibra.app",
      role: UserRole.ADMIN
    }
  });

  const samplePatient = await prisma.patient.upsert({
    where: { phone: "+5493425111111" },
    update: {},
    create: {
      firstName: "Lucia",
      lastName: "Gomez",
      phone: "+5493425111111",
      whatsappPhone: "+5493425111111",
      email: "lucia@example.com"
    }
  });

  const florencia = await prisma.professional.findUniqueOrThrow({
    where: { slug: "florencia" }
  });
  const osteopathy = await prisma.service.findUniqueOrThrow({
    where: { slug: "osteopathy" }
  });
  const start = setMinutes(setHours(addDays(new Date(), 1), 10), 0);
  const end = setMinutes(setHours(addDays(new Date(), 1), 11), 0);

  const appointment = await prisma.appointment.upsert({
    where: { confirmationCode: "EQ-SEEDED-001" },
    update: {},
    create: {
      professionalId: florencia.id,
      patientId: samplePatient.id,
      serviceId: osteopathy.id,
      status: AppointmentStatus.CONFIRMED,
      startsAt: start,
      endsAt: end,
      confirmationCode: "EQ-SEEDED-001",
      externalCalendarEventId: "mock-event-001",
      calendarProvider: CalendarProvider.GOOGLE
    }
  });

  const existingPatientConfirmationLog = await prisma.notificationLog.findFirst({
    where: {
      appointmentId: appointment.id,
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.APPOINTMENT_CONFIRMATION,
      recipientType: NotificationRecipientType.PATIENT,
      recipientAddress: samplePatient.whatsappPhone
    }
  });

  if (!existingPatientConfirmationLog) {
    await prisma.notificationLog.create({
      data: {
        appointmentId: appointment.id,
        channel: NotificationChannel.WHATSAPP,
        type: NotificationType.APPOINTMENT_CONFIRMATION,
        recipientType: NotificationRecipientType.PATIENT,
        recipientAddress: samplePatient.whatsappPhone,
        provider: "mock",
        status: NotificationStatus.SENT,
        sentAt: new Date()
      }
    });
  }

  const existingProfessionalConfirmationLog = await prisma.notificationLog.findFirst({
    where: {
      appointmentId: appointment.id,
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.APPOINTMENT_CONFIRMATION,
      recipientType: NotificationRecipientType.PROFESSIONAL,
      recipientAddress: florencia.whatsappPhone
    }
  });

  if (!existingProfessionalConfirmationLog) {
    await prisma.notificationLog.create({
      data: {
        appointmentId: appointment.id,
        channel: NotificationChannel.WHATSAPP,
        type: NotificationType.APPOINTMENT_CONFIRMATION,
        recipientType: NotificationRecipientType.PROFESSIONAL,
        recipientAddress: florencia.whatsappPhone,
        provider: "mock",
        status: NotificationStatus.SENT,
        sentAt: new Date()
      }
    });
  }

  const existingBookingPolicy = await prisma.bookingPolicy.findFirst({
    where: {
      name: "Default online booking policy"
    }
  });

  if (!existingBookingPolicy) {
    await prisma.bookingPolicy.create({
      data: {
        name: "Default online booking policy",
        appliesToAll: true,
        allowOnlineBooking: true,
        minimumNoticeHours: 12,
        cancellationNoticeHours: 12
      }
    });
  }

  const existingPaymentPolicy = await prisma.paymentPolicy.findFirst({
    where: {
      name: "Florencia osteopathy advance payment",
      professionalId: florencia.id,
      serviceId: osteopathy.id
    }
  });

  if (!existingPaymentPolicy) {
    await prisma.paymentPolicy.create({
      data: {
        name: "Florencia osteopathy advance payment",
        professionalId: florencia.id,
        serviceId: osteopathy.id,
        provider: PaymentProvider.MOCK,
        advancePercentage: 50,
        expiresAfterMinutes: 90,
        captureMode: "confirm_after_approval"
      }
    });
  }

  const existingPayment = await prisma.payment.findFirst({
    where: {
      appointmentId: appointment.id,
      provider: PaymentProvider.MOCK,
      amountInCents: 160000
    }
  });

  if (!existingPayment) {
    await prisma.payment.create({
      data: {
        appointmentId: appointment.id,
        provider: PaymentProvider.MOCK,
        status: PaymentStatus.DRAFT,
        amountInCents: 160000,
        paymentLinkUrl: "https://example.com/mock-payment/EQ-SEEDED-001"
      }
    });
  }

  const existingAuditLog = await prisma.auditLog.findFirst({
    where: {
      appointmentId: appointment.id,
      action: "appointment.seeded",
      entityType: "Appointment",
      entityId: appointment.id
    }
  });

  if (!existingAuditLog) {
    await prisma.auditLog.create({
      data: {
        appointmentId: appointment.id,
        actorType: AuditActorType.SYSTEM,
        action: "appointment.seeded",
        entityType: "Appointment",
        entityId: appointment.id,
        metadata: {
          seeded: true
        }
      }
    });
  }
}

main()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
