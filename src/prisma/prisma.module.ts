import { Global, Module } from '@nestjs/common';
import { db } from './db.js';
import { PRISMA_CLIENT, PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [{ provide: PRISMA_CLIENT, useValue: db }, PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
