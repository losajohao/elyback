import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { withUniqueConflict } from '../common/unique-conflict.js';

export interface AcademicYearSummary {
  id: string;
  year: number;
}

export interface GradeSummary {
  id: string;
  name: string;
  position: number;
}

export interface CourseSummary {
  id: string;
  name: string;
}

function compareNames(
  left: { id: string; name: string },
  right: { id: string; name: string },
): number {
  return (
    left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }) ||
    left.id.localeCompare(right.id)
  );
}

@Injectable()
export class AcademicsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createAcademicYear(institutionId: string, year: number) {
    return withUniqueConflict(() =>
      this.prisma.db.orm.public.AcademicYear.create({ institutionId, year }),
    );
  }

  async listAcademicYears(
    institutionId: string,
  ): Promise<AcademicYearSummary[]> {
    const years = await this.prisma.db.orm.public.AcademicYear.where({
      institutionId,
    })
      .orderBy((academicYear) => academicYear.year.asc())
      .all();
    return years.map(({ id, year }) => ({ id, year }));
  }

  async createGrade(
    institutionId: string,
    input: { name: string; position: number },
  ) {
    return withUniqueConflict(() =>
      this.prisma.db.orm.public.Grade.create({ institutionId, ...input }),
    );
  }

  async listGrades(institutionId: string): Promise<GradeSummary[]> {
    const grades = await this.prisma.db.orm.public.Grade.where({
      institutionId,
    }).all();
    return grades
      .sort(
        (left, right) =>
          left.position - right.position || compareNames(left, right),
      )
      .map(({ id, name, position }) => ({ id, name, position }));
  }

  async createCourse(institutionId: string, name: string) {
    return withUniqueConflict(() =>
      this.prisma.db.orm.public.Course.create({ institutionId, name }),
    );
  }

  async listCourses(institutionId: string): Promise<CourseSummary[]> {
    const courses = await this.prisma.db.orm.public.Course.where({
      institutionId,
    }).all();
    return courses.sort(compareNames).map(({ id, name }) => ({ id, name }));
  }

  async createSection(
    institutionId: string,
    input: { academicYearId: string; gradeId: string; name: string },
  ) {
    return withUniqueConflict(() =>
      this.prisma.db.transaction(async (tx) => {
        const academicYear = await tx.orm.public.AcademicYear.where({
          id: input.academicYearId,
          institutionId,
        })
          .select('id')
          .first();
        const grade = await tx.orm.public.Grade.where({
          id: input.gradeId,
          institutionId,
        })
          .select('id')
          .first();
        if (!academicYear || !grade) {
          throw new NotFoundException();
        }
        return tx.orm.public.Section.create({
          institutionId,
          academicYearId: academicYear.id,
          gradeId: grade.id,
          name: input.name,
        });
      }),
    );
  }

  async listSections(institutionId: string, academicYearId: string) {
    const academicYear = await this.prisma.db.orm.public.AcademicYear.where({
      id: academicYearId,
      institutionId,
    })
      .select('id')
      .first();
    if (!academicYear) throw new NotFoundException();

    const sections = await this.prisma.db.orm.public.Section.where({
      institutionId,
      academicYearId,
    })
      .include('grade')
      .all();
    return sections
      .sort(
        (left, right) =>
          left.grade.position - right.grade.position ||
          compareNames(left, right),
      )
      .map((section) => ({
        id: section.id,
        academicYearId: section.academicYearId,
        gradeId: section.gradeId,
        name: section.name,
        grade: {
          id: section.grade.id,
          name: section.grade.name,
          position: section.grade.position,
        },
      }));
  }

  async createAssignment(
    institutionId: string,
    sectionId: string,
    input: { courseId: string; membershipId: string },
  ) {
    return withUniqueConflict(
      () =>
        this.prisma.db.transaction(async (tx) => {
          const section = await tx.orm.public.Section.where({
            id: sectionId,
            institutionId,
          })
            .select('id')
            .first();
          const course = await tx.orm.public.Course.where({
            id: input.courseId,
            institutionId,
          })
            .select('id')
            .first();
          const teacher = await tx.orm.public.Membership.where({
            id: input.membershipId,
            institutionId,
            status: 'active',
          })
            .where((membership) =>
              membership.roles.some((role) => role.role.eq('teacher')),
            )
            .select('id')
            .first();
          if (!section || !course || !teacher) {
            throw new NotFoundException();
          }
          return tx.orm.public.TeachingAssignment.create({
            institutionId,
            sectionId: section.id,
            courseId: course.id,
            teacherMembershipId: teacher.id,
          });
        }),
      'This teaching assignment already exists.',
    );
  }

  async listSectionAssignments(institutionId: string, sectionId: string) {
    const section = await this.prisma.db.orm.public.Section.where({
      id: sectionId,
      institutionId,
    })
      .select('id')
      .first();
    if (!section) throw new NotFoundException();

    const assignments =
      await this.prisma.db.orm.public.TeachingAssignment.where({
        institutionId,
        sectionId: section.id,
      })
        .include('course', (course) => course.select('id', 'name'))
        .include('teacherMembership', (membership) =>
          membership
            .select('id')
            .include('user', (user) => user.select('id', 'fullName')),
        )
        .all();
    return assignments.map((assignment) => ({
      id: assignment.id,
      course: assignment.course
        ? { id: assignment.course.id, name: assignment.course.name }
        : null,
      teacher: assignment.teacherMembership?.user
        ? {
            membershipId: assignment.teacherMembership.id,
            userId: assignment.teacherMembership.user.id,
            fullName: assignment.teacherMembership.user.fullName,
          }
        : null,
    }));
  }

  async createEnrollment(
    institutionId: string,
    sectionId: string,
    membershipId: string,
  ) {
    return withUniqueConflict(
      () =>
        this.prisma.db.transaction(async (tx) => {
          const section = await tx.orm.public.Section.where({
            id: sectionId,
            institutionId,
          })
            .select('id', 'academicYearId')
            .first();
          const student = await tx.orm.public.Membership.where({
            id: membershipId,
            institutionId,
            status: 'active',
          })
            .where((membership) =>
              membership.roles.some((role) => role.role.eq('student')),
            )
            .select('id')
            .first();
          if (!section || !student) {
            throw new NotFoundException();
          }
          return tx.orm.public.Enrollment.create({
            institutionId,
            academicYearId: section.academicYearId,
            sectionId: section.id,
            studentMembershipId: student.id,
          });
        }),
      'The student already has an enrollment for this academic year.',
    );
  }

  async listSectionEnrollments(institutionId: string, sectionId: string) {
    const section = await this.prisma.db.orm.public.Section.where({
      id: sectionId,
      institutionId,
    })
      .select('id')
      .first();
    if (!section) throw new NotFoundException();

    const enrollments = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      sectionId: section.id,
    })
      .include('studentMembership', (membership) =>
        membership
          .select('id', 'username', 'status')
          .include('user', (user) => user.select('id', 'fullName'))
          .include('roles'),
      )
      .all();
    return enrollments
      .flatMap((enrollment) => {
        const membership = enrollment.studentMembership;
        if (
          !membership ||
          membership.status !== 'active' ||
          !membership.roles.some((role) => role.role === 'student') ||
          !membership.user
        ) {
          return [];
        }
        return [
          {
            enrollmentId: enrollment.id,
            membershipId: membership.id,
            username: membership.username,
            fullName: membership.user.fullName,
          },
        ];
      })
      .sort(
        (left, right) =>
          left.fullName.localeCompare(right.fullName, undefined, {
            sensitivity: 'base',
          }) || left.membershipId.localeCompare(right.membershipId),
      );
  }

  private async findTeacherMembershipId(
    institutionId: string,
    userId: string,
  ): Promise<string | undefined> {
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

  async listTeacherAssignments(institutionId: string, userId: string) {
    const teacherMembershipId = await this.findTeacherMembershipId(
      institutionId,
      userId,
    );
    if (!teacherMembershipId) return [];
    const assignments =
      await this.prisma.db.orm.public.TeachingAssignment.where({
        institutionId,
        teacherMembershipId,
      })
        .include('course', (course) => course.select('id', 'name'))
        .include('section', (section) =>
          section
            .select('id', 'name', 'academicYearId', 'gradeId')
            .include('academicYear', (year) => year.select('id', 'year'))
            .include('grade', (grade) =>
              grade.select('id', 'name', 'position'),
            ),
        )
        .all();
    return assignments.flatMap((assignment) => {
      const section = assignment.section;
      const course = assignment.course;
      if (!section || !section.academicYear || !section.grade || !course) {
        return [];
      }
      return [
        {
          id: assignment.id,
          academicYear: {
            id: section.academicYear.id,
            year: section.academicYear.year,
          },
          grade: {
            id: section.grade.id,
            name: section.grade.name,
            position: section.grade.position,
          },
          section: { id: section.id, name: section.name },
          course: { id: course.id, name: course.name },
        },
      ];
    });
  }

  async listTeacherSectionStudents(
    institutionId: string,
    userId: string,
    sectionId: string,
  ) {
    const teacherMembershipId = await this.findTeacherMembershipId(
      institutionId,
      userId,
    );
    if (!teacherMembershipId) throw new NotFoundException();
    const assignment = await this.prisma.db.orm.public.TeachingAssignment.where(
      { institutionId, sectionId, teacherMembershipId },
    )
      .select('id')
      .first();
    if (!assignment) throw new NotFoundException();

    const enrollments = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      sectionId,
    })
      .include('studentMembership', (membership) =>
        membership
          .select('id', 'username', 'status')
          .include('user', (user) => user.select('id', 'fullName'))
          .include('roles'),
      )
      .all();
    return enrollments
      .flatMap((enrollment) => {
        const membership = enrollment.studentMembership;
        if (
          !membership ||
          membership.status !== 'active' ||
          !membership.roles.some((role) => role.role === 'student') ||
          !membership.user
        ) {
          return [];
        }
        return [
          {
            membershipId: membership.id,
            username: membership.username,
            fullName: membership.user.fullName,
          },
        ];
      })
      .sort(
        (left, right) =>
          left.fullName.localeCompare(right.fullName, undefined, {
            sensitivity: 'base',
          }) || left.membershipId.localeCompare(right.membershipId),
      );
  }

  async listStudentEnrollments(institutionId: string, membershipId: string) {
    const enrollments = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      studentMembershipId: membershipId,
    })
      .include('academicYear', (year) => year.select('id', 'year'))
      .include('section', (section) =>
        section
          .select('id', 'name', 'gradeId')
          .include('grade', (grade) => grade.select('id', 'name', 'position'))
          .include('teachingAssignments', (assignments) =>
            assignments.include('course', (course) =>
              course.select('id', 'name'),
            ),
          ),
      )
      .all();
    return enrollments.flatMap((enrollment) => {
      if (!enrollment.academicYear || !enrollment.section?.grade) return [];
      const courses = new Map<string, string>();
      for (const assignment of enrollment.section.teachingAssignments) {
        if (assignment.course) {
          courses.set(assignment.course.id, assignment.course.name);
        }
      }
      return [
        {
          enrollmentId: enrollment.id,
          academicYear: {
            id: enrollment.academicYear.id,
            year: enrollment.academicYear.year,
          },
          grade: {
            id: enrollment.section.grade.id,
            name: enrollment.section.grade.name,
            position: enrollment.section.grade.position,
          },
          section: {
            id: enrollment.section.id,
            name: enrollment.section.name,
          },
          courses: [...courses]
            .map(([id, name]) => ({ id, name }))
            .sort(compareNames),
        },
      ];
    });
  }
}
