import { ConflictException } from '@nestjs/common';
import { SqlQueryError } from '@prisma/orm-family-sql/errors';

export async function withUniqueConflict<T>(
  operation: () => Promise<T>,
  message = 'A record with these values already exists.',
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (SqlQueryError.is(error) && error.sqlState === '23505') {
      throw new ConflictException(message);
    }
    throw error;
  }
}
