// E.164 simplificado: "+" seguido do código do país e do número, 8 a 15 dígitos ao todo.
const E164_REGEX = /^\+[1-9]\d{7,14}$/;

export function isValidPhone(phone: string): boolean {
  return E164_REGEX.test(phone);
}
