/**
 * Placa brasileira: o formato antigo (ABC1234) e o Mercosul (ABC1C34).
 *
 * Na troca de placa, o segundo número vira letra (0 vira A, 1 vira B, até 9
 * virar J) e o resto fica igual. Por isso a placa antiga e a nova do mesmo
 * carro são conversíveis uma na outra, e o histórico é guardado sempre pela
 * forma Mercosul: quem trocou a placa continua abrindo o mesmo histórico com
 * qualquer uma das duas.
 */

const DIGIT_LETTERS = 'ABCDEFGHIJ';
export const PLATE_LENGTH = 7;

/** Filtra a digitação posição a posição: letra onde é letra, número onde é número. */
export function typePlate(raw: string): string {
  let out = '';
  for (const ch of raw.toUpperCase()) {
    if (out.length === PLATE_LENGTH) break;
    const pos = out.length;
    const letter = /[A-Z]/.test(ch);
    const digit = /[0-9]/.test(ch);
    if (pos <= 2 ? letter : pos === 4 ? letter || digit : digit) out += ch;
  }
  return out;
}

export function isPlate(plate: string): boolean {
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate);
}

/** Forma Mercosul da placa, que é a chave do histórico. */
export function canonicalPlate(plate: string): string {
  const p = plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!isPlate(p)) return p;
  const fifth = p[4];
  return /[0-9]/.test(fifth) ? p.slice(0, 4) + DIGIT_LETTERS[Number(fifth)] + p.slice(5) : p;
}

/** A forma antiga (ABC-1234) da placa, ou null quando ela só existe no Mercosul. */
export function legacyPlate(plate: string): string | null {
  const p = canonicalPlate(plate);
  if (!isPlate(p)) return null;
  const digit = DIGIT_LETTERS.indexOf(p[4]);
  return digit < 0 ? null : `${p.slice(0, 3)}-${p[3]}${digit}${p.slice(5)}`;
}

/** Placa escrita em um documento, em qualquer formatação. Null se não for placa. */
export function parsePlate(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const p = canonicalPlate(text);
  return isPlate(p) ? p : null;
}
