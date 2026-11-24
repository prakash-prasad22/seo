import { hash, verify } from '@node-rs/argon2';

/** OWASP-recommended Argon2id parameters (19 MiB, t=2, p=1). */
const OPTS = { algorithm: 2 as const, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (plain: string) => hash(plain, OPTS);

export async function verifyPassword(hashed: string, plain: string) {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

/** Used for unknown emails so response timing does not reveal account existence. */
let dummy: string | undefined;
export async function burnTime(plain: string) {
  dummy ??= await hash('dummy-password-for-timing', OPTS);
  await verifyPassword(dummy, plain);
}
