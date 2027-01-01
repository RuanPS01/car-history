/** Criptografia do navegador (Web Crypto), sem dependência. */
import { idbGet, idbPut } from './idb';

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  // Em pedaços: espalhar um arquivo inteiro em argumentos estoura a pilha.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
}

const PASSWORD_ITERATIONS = 210_000;

/** Verificador da senha no modo local: PBKDF2 com sal próprio de cada histórico. */
export async function hashPassword(password: string, saltB64: string): Promise<string> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: base64ToBytes(saltB64), iterations: PASSWORD_ITERATIONS },
    material,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

export function newSalt(): string {
  return bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));
}

/**
 * Chave deste aparelho, que cifra a chave de API da IA no localStorage. Ela é
 * criada como não exportável e vive no IndexedDB: dá para usar, mas nem o
 * próprio app consegue ler os bytes dela.
 */
async function deviceKey(): Promise<CryptoKey> {
  const stored = await idbGet<CryptoKey>('keys', 'device');
  if (stored) return stored;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await idbPut('keys', key, 'device');
  return key;
}

export async function sealText(plain: string): Promise<string> {
  if (!plain) return '';
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await deviceKey(),
    new TextEncoder().encode(plain),
  );
  return `${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipher))}`;
}

/** Abre o que `sealText` fechou; vazio quando a chave do aparelho mudou. */
export async function openText(sealed: string): Promise<string> {
  const [iv, data] = sealed.split('.');
  if (!iv || !data) return '';
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(iv) },
      await deviceKey(),
      base64ToBytes(data),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return '';
  }
}
