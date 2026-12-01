import { createHash, randomBytes } from 'node:crypto';

/** Opaque random token for refresh tokens / password reset links. */
export const generateToken = (bytes = 32) =>
  randomBytes(bytes).toString('base64url');

/** Fast deterministic hash — fine for high-entropy random tokens (not for passwords). */
export const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');
