import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import {
  InstitutionRoleGuard,
  PlatformAdminGuard,
  SessionAuthGuard,
} from './auth.guards.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthRepository,
    AuthService,
    InstitutionRoleGuard,
    PlatformAdminGuard,
    { provide: APP_GUARD, useClass: SessionAuthGuard },
  ],
  exports: [
    AuthRepository,
    AuthService,
    InstitutionRoleGuard,
    PlatformAdminGuard,
  ],
})
export class AuthModule {}
