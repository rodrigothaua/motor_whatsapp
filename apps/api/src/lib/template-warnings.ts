const RECOGNIZED_TAGS = ["{nome}", "{servico}", "{dias}"];

export function templateWarnings(template: string): string[] {
  const hasRecognizedTag = RECOGNIZED_TAGS.some((tag) => template.includes(tag));
  if (hasRecognizedTag) {
    return [];
  }
  return [
    "Nenhuma tag reconhecida ({nome}, {servico}, {dias}) foi encontrada no template.",
  ];
}
