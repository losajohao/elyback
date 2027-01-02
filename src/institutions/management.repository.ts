import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthRepository } from '../auth/auth.repository.js';
import { hashPassword } from '../auth/password-hasher.js';
import { withUniqueConflict } from '../common/unique-conflict.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface InstitutionSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export interface StaffSummary {
  membershipId: string;
  userId: string;
  email: string | null;
  fullName: string;
  status: string;
}

export interface StudentSummary {
  membershipId: string;
  userId: string;
  username: string | null;
  fullName: string;
  status: string;
}

@Injectable()
export class ManagementRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthRepository,
  ) {}

  async createInstitution(input: {
    name: string;
    slug: string;
    adminEmail: string;
    adminFullName: string;
    adminPassword: string;
  }) {
    const passwordHash = await hashPassword(input.adminPassword);
    return withUniqueConflict(() =>
      this.prisma.db.transaction(async (tx) => {
        const existingInstitution = await tx.orm.public.Institution.where({
          slug: input.slug,
        })
          .select('id')
          .first();
        if (existingInstitution) {
          throw new ConflictException('Institution slug already exists.');
        }

        const existingUser = await tx.orm.public.User.where({
          email: input.adminEmail,
        })
          .select('id', 'fullName', 'passwordHash')
          .first();
        if (existingUser && !existingUser.passwordHash) {
          throw new ConflictException(
            'Email already exists without a staff credential.',
          );
        }

        const user =
          existingUser ??
          (await tx.orm.public.User.select('id').create({
            email: input.adminEmail,
            fullName: input.adminFullName,
            passwordHash,
          }));
        const institution = await tx.orm.public.Institution.create({
          name: input.name,
          slug: input.slug,
        });
        const membership = await tx.orm.public.Membership.create({
          institutionId: institution.id,
          userId: user.id,
        });
        await tx.orm.public.MembershipRole.create({
          institutionId: institution.id,
          membershipId: membership.id,
          role: 'admin',
        });
        return {
          institutionId: institution.id,
          adminUserId: user.id,
          membershipId: membership.id,
          linkedExistingUser: Boolean(existingUser),
        };
      }),
    );
  }

  async resetStudentPassword(
    institutionId: string,
    membershipId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.prisma.db.transaction(async (tx) => {
      const membership = await tx.orm.public.Membership.where({
        id: membershipId,
        institutionId,
      })
        .include('user', (user) =>
          user
            .select('id', 'email', 'isPlatformAdmin')
            .include('memberships', (memberships) => memberships.select('id')),
        )
        .include('roles')
        .first();
      if (
        !membership ||
        !membership.user ||
        !membership.roles.some((role) => role.role === 'student')
      ) {
        throw new NotFoundException('Student membership not found.');
      }
      if (
        membership.user.email !== null ||
        membership.user.isPlatformAdmin ||
        membership.user.memberships.some((other) => other.id !== membership.id)
      ) {
        throw new ConflictException(
          'This student account cannot be reset from an institution.',
        );
      }
      await this.auth.setPasswordAndRevokeSessions(
        tx,
        membership.user.id,
        passwordHash,
      );
    });
  }
  async listInstitutions(): Promise<InstitutionSummary[]> {
    const institutions = await this.prisma.db.orm.public.Institution.all();
    return institutions
      .sort(
        (left, right) =>
          left.name.localeCompare(right.name, undefined, {
            sensitivity: 'base',
          }) || left.id.localeCompare(right.id),
      )
      .map(({ id, name, slug, status }) => ({ id, name, slug, status }));
  }

  async createTeacher(
    institutionId: string,
    input: { email: string; fullName: string; password: string },
  ) {
    const passwordHash = await hashPassword(input.password);
    return withUniqueConflict(() =>
      this.prisma.db.transaction(async (tx) => {
        const existingUser = await tx.orm.public.User.where({
          email: input.email,
        })
          .select('id', 'fullName', 'passwordHash')
          .first();
        if (existingUser && !existingUser.passwordHash) {
          throw new ConflictException(
            'Email already exists without a staff credential.',
          );
        }

        const user =
          existingUser ??
          (await tx.orm.public.User.select('id').create({
            email: input.email,
            fullName: input.fullName,
            passwordHash,
          }));
        const existingMembership = await tx.orm.public.Membership.where({
          institutionId,
          userId: user.id,
        })
          .include('roles')
          .first();
        if (existingMembership?.roles.some((role) => role.role === 'teacher')) {
          throw new ConflictException(
            'This person is already a teacher in this institution.',
          );
        }
        const membership =
          existingMembership ??
          (await tx.orm.public.Membership.create({
            institutionId,
            userId: user.id,
          }));
        await tx.orm.public.MembershipRole.create({
          institutionId,
          membershipId: membership.id,
          role: 'teacher',
        });
        return {
          membershipId: membership.id,
          userId: user.id,
          email: input.email,
          fullName: existingUser ? existingUser.fullName : input.fullName,
          linkedExistingUser: Boolean(existingUser),
        };
      }),
    );
  }

  async createStudent(
    institutionId: string,
    input: { fullName: string; username: string; password: string },
  ) {
    const passwordHash = await hashPassword(input.password);
    return withUniqueConflict(() =>
      this.prisma.db.transaction(async (tx) => {
        const duplicate = await tx.orm.public.Membership.where({
          institutionId,
          username: input.username,
        })
          .select('id')
          .first();
        if (duplicate) {
          throw new ConflictException(
            'Username already exists in this institution.',
          );
        }
        const user = await tx.orm.public.User.select('id').create({
          fullName: input.fullName,
          passwordHash,
        });
        const membership = await tx.orm.public.Membership.create({
          institutionId,
          userId: user.id,
          username: input.username,
        });
        await tx.orm.public.MembershipRole.create({
          institutionId,
          membershipId: membership.id,
          role: 'student',
        });
        return {
          membershipId: membership.id,
          userId: user.id,
          username: input.username,
          fullName: input.fullName,
        };
      }),
    );
  }

  async listTeachers(institutionId: string): Promise<StaffSummary[]> {
    const memberships = await this.prisma.db.orm.public.Membership.where({
      institutionId,
    })
      .where((membership) =>
        membership.roles.some((role) => role.role.eq('teacher')),
      )
      .include('user', (user) => user.select('id', 'email', 'fullName'))
      .include('roles')
      .all();
    return memberships
      .flatMap((membership) =>
        membership.user &&
        membership.roles.some((role) => role.role === 'teacher')
          ? [
              {
                membershipId: membership.id,
                userId: membership.user.id,
                email: membership.user.email,
                fullName: membership.user.fullName,
                status: membership.status,
              },
            ]
          : [],
      )
      .sort(
        (left, right) =>
          left.fullName.localeCompare(right.fullName, undefined, {
            sensitivity: 'base',
          }) || left.userId.localeCompare(right.userId),
      );
  }

  async listStudents(institutionId: string): Promise<StudentSummary[]> {
    const memberships = await this.prisma.db.orm.public.Membership.where({
      institutionId,
    })
      .where((membership) =>
        membership.roles.some((role) => role.role.eq('student')),
      )
      .include('user', (user) => user.select('id', 'fullName'))
      .include('roles')
      .all();
    return memberships
      .flatMap((membership) =>
        membership.user &&
        membership.roles.some((role) => role.role === 'student')
          ? [
              {
                membershipId: membership.id,
                userId: membership.user.id,
                username: membership.username,
                fullName: membership.user.fullName,
                status: membership.status,
              },
            ]
          : [],
      )
      .sort(
        (left, right) =>
          left.fullName.localeCompare(right.fullName, undefined, {
            sensitivity: 'base',
          }) || left.userId.localeCompare(right.userId),
      );
  }
}
