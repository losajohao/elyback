import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Comprueba quién puede trabajar en un curso de una sección. */
@Injectable()
export class CourseAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async teachingMembershipId(institutionId: string, userId: string) {
    const membership = await this.prisma.db.orm.public.Membership.where({
      institutionId,
      userId,
      status: 'active',
    })
      .where((candidate) =>
        candidate.roles.some((role) => role.role.eq('teacher')),
      )
      .select('id')
      .first();
    return membership?.id;
  }

  /** Devuelve la pertenencia del profesor asignado o responde 404. */
  async requireTeacher(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    const membershipId = await this.teachingMembershipId(institutionId, userId);
    if (!membershipId) throw new NotFoundException();
    const assignment = await this.prisma.db.orm.public.TeachingAssignment.where(
      { institutionId, sectionId, courseId, teacherMembershipId: membershipId },
    )
      .select('id')
      .first();
    if (!assignment) throw new NotFoundException();
    return membershipId;
  }

  /** Responde 404 si el alumno no está matriculado en la sección. */
  async requireStudent(
    institutionId: string,
    membershipId: string,
    sectionId: string,
    courseId: string,
  ): Promise<void> {
    const course = await this.prisma.db.orm.public.Course.where({
      id: courseId,
      institutionId,
    })
      .select('id')
      .first();
    const enrollment = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      sectionId,
      studentMembershipId: membershipId,
    })
      .select('id')
      .first();
    if (!course || !enrollment) throw new NotFoundException();
  }
}
