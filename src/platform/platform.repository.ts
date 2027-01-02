import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthRepository } from '../auth/auth.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PlatformRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthRepository,
  ) {}

  async resetStaffPassword(email: string, passwordHash: string): Promise<void> {
    await this.prisma.db.transaction(async (tx) => {
      const user = await tx.orm.public.User.where({ email })
        .select('id', 'isPlatformAdmin')
        .first();
      if (!user) {
        throw new NotFoundException('User not found.');
      }
      if (user.isPlatformAdmin) {
        throw new ConflictException(
          'Platform administrators cannot be reset from this endpoint.',
        );
      }
      await this.auth.setPasswordAndRevokeSessions(tx, user.id, passwordHash);
    });
  }
}
