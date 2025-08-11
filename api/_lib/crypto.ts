import crypto from 'crypto';

function getKeyBytesFromBase64(base64Key: string): Buffer {
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== 32) {
    throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes (base64 of 32 bytes)');
  }
  return key;
}

export function encryptString(plainText: string, base64Key: string): string {
  const key = getKeyBytesFromBase64(base64Key);
  const iv = crypto.randomBytes(12); // AES-GCM nonce
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Pack as: iv || authTag || ciphertext
  const payload = Buffer.concat([iv, authTag, ciphertext]).toString('base64');
  return payload;
}

export function decryptString(payloadBase64: string, base64Key: string): string {
  const key = getKeyBytesFromBase64(base64Key);
  const payload = Buffer.from(payloadBase64, 'base64');
  const iv = payload.subarray(0, 12);
  const authTag = payload.subarray(12, 28);
  const ciphertext = payload.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString('utf8');
}


