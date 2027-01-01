import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import {
  InstitutionRoleGuard,
  PlatformAdminGuard,
  SessionAuthGuard,
  StudentSessionGuard,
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
    StudentSessionGuard,
    { provide: APP_GUARD, useClass: SessionAuthGuard },
  ],
  exports: [
    AuthRepository,
    AuthService,
    InstitutionRoleGuard,
    PlatformAdminGuard,
    StudentSessionGuard,
  ],
})
export class AuthModule {}
