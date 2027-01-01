import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface LoginCandidate {
  userId: string;
  email: string | null;
  fullName: string;
  passwordHash: string | null;
  membershipId: string | null;
  institutionId: string | null;
  institutionCode: string | null;
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
  isPlatformAdmin: boolean;
}

export interface SessionIdentity {
  userId: string;
  email: string | null;
  fullName: string;
  membershipId: string | null;
  institutionId: string | null;
  institutionCode: string | null;
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
  isPlatformAdmin: boolean;
}

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findStudent(institutionCode: string, username: string) {
    const institution = await this.prisma.db.orm.public.Institution.where({
      slug: institutionCode,
    })
      .select('id')
      .first();
    if (!institution) return undefined;
    const memberships = await this.prisma.db.orm.public.Membership.where({
      institutionId: institution.id,
      username,
    })
      .include('user')
      .include('institution')
      .include('roles')
      .all();
    const membership = memberships[0];
    if (!membership) return undefined;

    return {
      userId: membership.user.id,
      email: membership.user.email,
      fullName: membership.user.fullName,
      passwordHash: membership.user.passwordHash,
      membershipId: membership.id,
      institutionId: membership.institutionId,
      institutionCode: membership.institution.slug,
      membershipActive: membership.status === 'active',
      institutionActive: membership.institution.status === 'active',
      hasRequiredRole: membership.roles.some((role) => role.role === 'student'),
      isPlatformAdmin: membership.user.isPlatformAdmin,
    } satisfies LoginCandidate;
  }

  async findStaff(email: string) {
    const user = await this.prisma.db.orm.public.User.where({ email })
      .include('memberships', (memberships) =>
        memberships.include('institution').include('roles'),
      )
      .first();
    if (!user) return undefined;

    const hasRequiredRole = user.memberships.some(
      (membership) =>
        membership.status === 'active' &&
        membership.institution.status === 'active' &&
        membership.roles.some(
          (role) => role.role === 'admin' || role.role === 'teacher',
        ),
    );
    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      passwordHash: user.passwordHash,
      membershipId: null,
      institutionId: null,
      institutionCode: null,
      membershipActive: true,
      institutionActive: true,
      hasRequiredRole: user.isPlatformAdmin || hasRequiredRole,
      isPlatformAdmin: user.isPlatformAdmin,
    } satisfies LoginCandidate;
  }

  async createSession(
    userId: string,
    membershipId: string | null,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.prisma.db.orm.public.Session.create({
      userId,
      membershipId,
      tokenHash,
      expiresAt,
    });
  }

  async findSession(tokenHash: string) {
    const session = await this.prisma.db.orm.public.Session.where({ tokenHash })
      .include('user', (user) =>
        user
          .select('id', 'email', 'fullName', 'isPlatformAdmin')
          .include('memberships', (memberships) =>
            memberships.include('institution').include('roles'),
          ),
      )
      .include('membership', (membership) =>
        membership.include('institution').include('roles'),
      )
      .first();
    if (!session || !session.user || session.expiresAt <= new Date()) {
      return undefined;
    }

    const membership = session.membership;
    const hasRequiredRole = membership
      ? membership.roles.some((role) => role.role === 'student')
      : session.user.isPlatformAdmin ||
        session.user.memberships.some(
          (candidate) =>
            candidate.status === 'active' &&
            candidate.institution.status === 'active' &&
            candidate.roles.some(
              (role) => role.role === 'admin' || role.role === 'teacher',
            ),
        );
    return {
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      membershipId: membership?.id ?? null,
      institutionId: membership?.institutionId ?? null,
      institutionCode: membership?.institution.slug ?? null,
      membershipActive: membership?.status === 'active' || !membership,
      institutionActive:
        membership?.institution.status === 'active' || !membership,
      hasRequiredRole,
      isPlatformAdmin: session.user.isPlatformAdmin,
    } satisfies SessionIdentity;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.prisma.db.orm.public.Session.where({ tokenHash }).deleteFirst();
  }

  async hasInstitutionRole(
    userId: string,
    institutionId: string,
    role: string,
  ): Promise<boolean> {
    const memberships = await this.prisma.db.orm.public.Membership.where({
      institutionId,
      userId,
    })
      .include('institution')
      .include('roles')
      .all();
    return memberships.some(
      (membership) =>
        membership.status === 'active' &&
        membership.institution.status === 'active' &&
        membership.roles.some((membershipRole) => membershipRole.role === role),
    );
  }

  async isPlatformAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.db.orm.public.User.where({ id: userId })
      .select('isPlatformAdmin')
      .first();
    return user?.isPlatformAdmin ?? false;
  }
}
