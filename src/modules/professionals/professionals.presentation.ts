export function getProfessionalServicesLabel(professional: {
  specialty: string | null;
  services: Array<{
    service: {
      name: string;
    };
  }>;
}) {
  const serviceNames = professional.services.map((entry) => entry.service.name).filter(Boolean);

  if (serviceNames.length > 0) {
    return serviceNames.join(" · ");
  }

  return professional.specialty ?? "Sin servicios asignados";
}
