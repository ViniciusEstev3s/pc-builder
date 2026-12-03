import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const PAYLOAD_VERSION = 'v1';

let cachedKey: Buffer | null = null;
let cachedRawKey: string | undefined;

function parseEncryptionKey(raw: string): Buffer {
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const fromBase64 = Buffer.from(trimmed, 'base64');
  if (fromBase64.length === 32) {
    return fromBase64;
  }
  throw new Error(
    'ENCRYPTION_KEY inválida. Defina uma chave de 32 bytes em hex (64 caracteres) ou base64 (44 caracteres).',
  );
}

export function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || !raw.trim()) {
    throw new Error('Variável de ambiente ENCRYPTION_KEY não configurada no servidor.');
  }
  if (cachedKey && cachedRawKey === raw) {
    return cachedKey;
  }
  cachedKey = parseEncryptionKey(raw);
  cachedRawKey = raw;
  return cachedKey;
}

/**
 * Criptografa um valor sensível com AES-256-GCM usando IV aleatório único de 12 bytes
 * e tag de autenticação de 16 bytes.
 * Formato retornado: `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>`
 */
export function encryptSensitive(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

/**
 * Descriptografa um payload `v1:<iv>:<tag>:<ciphertext>` gerado por `encryptSensitive`,
 * validando integralmente a tag de autenticação GCM.
 */
export function decryptSensitive(payload: string): string {
  const key = getEncryptionKey();
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new Error('Formato de dado criptografado inválido.');
  }

  const [, ivB64, tagB64, cipherB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(cipherB64, 'base64');

  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Metadados criptográficos inválidos (IV ou tag GCM).');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_BYTES });
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function encryptOptional(value: string | null | undefined): string | null {
  if (!value) return null;
  return encryptSensitive(value);
}

export function decryptOptional(payload: string | null | undefined): string | null {
  if (!payload) return null;
  return decryptSensitive(payload);
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashSessionToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET?.trim() || process.env.ENCRYPTION_KEY?.trim();
  if (!secret) {
    throw new Error('Configure AUTH_SECRET ou ENCRYPTION_KEY no servidor.');
  }
  return createHmac('sha256', secret).update(rawToken).digest('hex');
}
