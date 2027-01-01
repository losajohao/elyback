import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthRepository } from './auth.repository.js';
import {
  IS_PUBLIC_ROUTE,
  REQUIRED_INSTITUTION_ROLE,
  type InstitutionRole,
} from './auth.decorators.js';
import { AuthService, type AuthenticatedIdentity } from './auth.service.js';
import { sessionTokenFromRequest } from './session-cookie.js';

export type AuthenticatedRequest = Request & { user?: AuthenticatedIdentity };

@Injectable()
export class StudentSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user?.type !== 'student' || !request.user.institution) {
      throw new ForbiddenException();
    }
    return true;
  }
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_ROUTE,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = sessionTokenFromRequest(request);
    if (!token) throw new UnauthorizedException('Invalid session.');
    request.user = await this.auth.authenticate(token);
    return true;
  }
}

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly repository: AuthRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;
    if (
      !user ||
      user.type !== 'staff' ||
      !(await this.repository.isPlatformAdmin(user.id))
    ) {
      throw new ForbiddenException();
    }
    return true;
  }
}

@Injectable()
export class InstitutionRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly repository: AuthRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const role = this.reflector.getAllAndOverride<InstitutionRole>(
      REQUIRED_INSTITUTION_ROLE,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawInstitutionId = request.params['institutionId'];
    const institutionId = Array.isArray(rawInstitutionId)
      ? rawInstitutionId[0]
      : rawInstitutionId;
    const user = request.user;
    if (!role || !institutionId || !user) throw new ForbiddenException();

    if (user.type === 'student') {
      if (
        role !== 'student' ||
        user.institution?.id !== institutionId ||
        !(await this.repository.hasInstitutionRole(
          user.id,
          institutionId,
          role,
        ))
      ) {
        throw new ForbiddenException();
      }
      return true;
    }

    if (
      !(await this.repository.hasInstitutionRole(user.id, institutionId, role))
    ) {
      throw new ForbiddenException();
    }
    return true;
  }
}
