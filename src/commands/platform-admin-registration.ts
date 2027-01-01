import type { PrismaClient } from '../prisma/prisma.service.js';
import { hashPassword } from '../auth/password-hasher.js';

export async function createFirstPlatformAdmin(
  prisma: PrismaClient,
  input: { email: string; fullName: string; password: string },
): Promise<string> {
  if (
    !/^\S+@\S+\.\S+$/.test(input.email) ||
    !input.fullName.trim() ||
    input.password.length < 12 ||
    input.password.length > 128
  ) {
    throw new Error('The platform administrator details are invalid.');
  }
  const passwordHash = await hashPassword(input.password);
  const userId = await prisma.transaction(async (tx) => {
    // Prisma ORM has no pg_advisory_xact_lock operation; keep this transaction lock in SQL.
    await tx.query(
      tx.raw.sql`SELECT pg_advisory_xact_lock(731245, 1) IS NULL AS locked`
        .returnsRow({ locked: 'pg/bool@1' })
        .build(),
    );
    const existing = await tx.orm.public.User.where({ isPlatformAdmin: true })
      .select('id')
      .first();
    if (existing) {
      throw new Error('A platform administrator already exists.');
    }
    const user = await tx.orm.public.User.select('id').create({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
      isPlatformAdmin: true,
    });
    return user.id;
  });
  return userId;
}
