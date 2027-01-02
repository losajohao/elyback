import { Injectable } from '@nestjs/common';
import { PrismaService, type PrismaClient } from '../prisma/prisma.service.js';

type TransactionCallback = Parameters<PrismaClient['transaction']>[0];
export type PrismaTransaction = Parameters<TransactionCallback>[0];

export type StaffInstitutionRole = 'admin' | 'teacher';

export interface StaffInstitutionIdentity {
  id: string;
  name: string;
  code: string;
  membershipId: string;
  roles: StaffInstitutionRole[];
}

export interface StudentInstitutionIdentity {
  id: string;
  name: string;
  code: string;
  membershipId: string;
}

export interface IdentitySource {
  userId: string;
  email: string | null;
  fullName: string;
  isPlatformAdmin: boolean;
  membershipId: string | null;
  institution: StudentInstitutionIdentity | null;
  institutions: StaffInstitutionIdentity[];
}

export interface LoginCandidate extends IdentitySource {
  passwordHash: string | null;
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
}

export interface SessionIdentity extends IdentitySource {
  membershipActive: boolean;
  institutionActive: boolean;
  hasRequiredRole: boolean;
}

interface MembershipForIdentity {
  id: string;
  status: string;
  institution: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  roles: { role: string }[];
}

function staffInstitutionsFrom(
  memberships: MembershipForIdentity[],
): StaffInstitutionIdentity[] {
  return memberships
    .flatMap((membership) => {
      if (
        membership.status !== 'active' ||
        membership.institution.status !== 'active'
      ) {
        return [];
      }
      const roles = (['admin', 'teacher'] as const).filter((role) =>
        membership.roles.some((membershipRole) => membershipRole.role === role),
      );
      if (roles.length === 0) return [];
      return [
        {
          id: membership.institution.id,
          name: membership.institution.name,
          code: membership.institution.slug,
          membershipId: membership.id,
          roles,
        },
      ];
    })
    .sort(
      (left, right) =>
        left.name.localeCompare(right.name, undefined, {
          sensitivity: 'base',
        }) || left.id.localeCompare(right.id),
    );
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
      institution: {
        id: membership.institutionId,
        name: membership.institution.name,
        code: membership.institution.slug,
        membershipId: membership.id,
      },
      institutions: [],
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

    const institutions = staffInstitutionsFrom(user.memberships);
    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      passwordHash: user.passwordHash,
      membershipId: null,
      institution: null,
      institutions,
      membershipActive: true,
      institutionActive: true,
      hasRequiredRole: user.isPlatformAdmin || institutions.length > 0,
      isPlatformAdmin: user.isPlatformAdmin,
    } satisfies LoginCandidate;
  }

  async findPasswordAccount(userId: string) {
    return this.prisma.db.orm.public.User.where({ id: userId })
      .select('passwordHash')
      .first();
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
    const institutions = membership
      ? []
      : staffInstitutionsFrom(session.user.memberships);
    const hasRequiredRole = membership
      ? membership.roles.some((role) => role.role === 'student')
      : session.user.isPlatformAdmin || institutions.length > 0;
    return {
      userId: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      membershipId: membership?.id ?? null,
      institution: membership
        ? {
            id: membership.institutionId,
            name: membership.institution.name,
            code: membership.institution.slug,
            membershipId: membership.id,
          }
        : null,
      institutions,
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

  async setPasswordAndRevokeSessions(
    tx: PrismaTransaction,
    userId: string,
    passwordHash: string,
    keepTokenHash?: string,
  ): Promise<void> {
    await tx.orm.public.User.where({ id: userId }).updateFirst({
      passwordHash,
    });
    if (keepTokenHash === undefined) {
      await tx.orm.public.Session.where({ userId }).deleteAll();
    } else {
      await tx.orm.public.Session.where({ userId })
        .where((session) => session.tokenHash.neq(keepTokenHash))
        .deleteAll();
    }
  }

  async changePassword(
    userId: string,
    passwordHash: string,
    keepTokenHash?: string,
  ): Promise<void> {
    await this.prisma.db.transaction(async (tx) => {
      await this.setPasswordAndRevokeSessions(
        tx,
        userId,
        passwordHash,
        keepTokenHash,
      );
    });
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
