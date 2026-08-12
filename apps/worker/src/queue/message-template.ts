export interface TemplateData {
  customerName: string;
  serviceName: string;
  daysSinceAttended: number;
}

export function renderTemplate(template: string, data: TemplateData): string {
  return template
    .replaceAll("{nome}", data.customerName)
    .replaceAll("{servico}", data.serviceName)
    .replaceAll("{dias}", String(data.daysSinceAttended));
}
