import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { withUniqueConflict } from '../common/unique-conflict.js';
import { CourseAccessRepository } from '../content/course-access.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface StoredSubmission {
  id: string;
  text: string | null;
  url: string | null;
  submittedAt: Date;
  grade: number | null;
  feedback: string | null;
}

function toSubmissionView(submission: StoredSubmission, dueAt: Date) {
  return {
    id: submission.id,
    text: submission.text,
    url: submission.url,
    submittedAt: submission.submittedAt,
    late: submission.submittedAt > dueAt,
    grade: submission.grade,
    feedback: submission.feedback,
  };
}

@Injectable()
export class TasksRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CourseAccessRepository,
  ) {}

  private async requireTask(institutionId: string, taskId: string) {
    const task = await this.prisma.db.orm.public.Task.where({
      institutionId,
      id: taskId,
    })
      .select('id', 'sectionId', 'courseId', 'title', 'description', 'dueAt')
      .first();
    if (!task) throw new NotFoundException();
    return task;
  }

  async createTask(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
    input: { title: string; description: string | null; dueAt: Date },
  ) {
    const teacherMembershipId = await this.access.requireTeacher(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
    return this.prisma.db.orm.public.Task.select(
      'id',
      'title',
      'description',
      'dueAt',
    ).create({
      institutionId,
      sectionId,
      courseId,
      teacherMembershipId,
      ...input,
    });
  }

  async listTeacherTasks(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    await this.access.requireTeacher(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
    const tasks = await this.prisma.db.orm.public.Task.where({
      institutionId,
      sectionId,
      courseId,
    })
      .orderBy([(task) => task.dueAt.desc(), (task) => task.id.desc()])
      .include('submissions', (submissions) => submissions.select('grade'))
      .select('id', 'title', 'description', 'dueAt')
      .all();
    return tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      dueAt: task.dueAt,
      submittedCount: task.submissions.length,
      pendingCount: task.submissions.filter(({ grade }) => grade === null)
        .length,
    }));
  }

  async listTaskSubmissions(
    institutionId: string,
    userId: string,
    taskId: string,
  ) {
    const task = await this.requireTask(institutionId, taskId);
    await this.access.requireTeacher(
      institutionId,
      userId,
      task.sectionId,
      task.courseId,
    );
    const enrollments = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      sectionId: task.sectionId,
    })
      .include('studentMembership', (membership) =>
        membership
          .select('id', 'username')
          .include('user', (user) => user.select('fullName')),
      )
      .all();
    const submissions = await this.prisma.db.orm.public.Submission.where({
      institutionId,
      taskId: task.id,
    }).all();
    const byStudent = new Map(
      submissions.map((submission) => [
        submission.studentMembershipId,
        submission,
      ]),
    );
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      dueAt: task.dueAt,
      students: enrollments
        .flatMap(({ studentMembership }) => {
          if (!studentMembership?.user) return [];
          const submission = byStudent.get(studentMembership.id);
          return [
            {
              membershipId: studentMembership.id,
              username: studentMembership.username,
              fullName: studentMembership.user.fullName,
              submission: submission
                ? toSubmissionView(submission, task.dueAt)
                : null,
            },
          ];
        })
        .sort(
          (left, right) =>
            left.fullName.localeCompare(right.fullName, undefined, {
              sensitivity: 'base',
            }) || left.membershipId.localeCompare(right.membershipId),
        ),
    };
  }

  async gradeSubmission(
    institutionId: string,
    userId: string,
    submissionId: string,
    input: { grade: number; feedback: string | null; submittedAt: Date },
  ): Promise<void> {
    const submission = await this.prisma.db.orm.public.Submission.where({
      institutionId,
      id: submissionId,
    })
      .select('id', 'taskId')
      .first();
    if (!submission) throw new NotFoundException();
    const task = await this.requireTask(institutionId, submission.taskId);
    const gradedByMembershipId = await this.access.requireTeacher(
      institutionId,
      userId,
      task.sectionId,
      task.courseId,
    );
    // La condición va en el propio UPDATE: si el alumno cambió su entrega
    // mientras se calificaba, no se modifica ninguna fila.
    const updated = await this.prisma.db.orm.public.Submission.where({
      institutionId,
      id: submission.id,
      submittedAt: input.submittedAt,
    }).updateAndCount({
      grade: input.grade,
      feedback: input.feedback,
      gradedAt: new Date(),
      gradedByMembershipId,
    });
    if (updated === 0) {
      throw new ConflictException('The submission changed. Review it again.');
    }
  }

  async listStudentTasks(
    institutionId: string,
    membershipId: string,
    sectionId: string,
    courseId: string,
  ) {
    await this.access.requireStudent(
      institutionId,
      membershipId,
      sectionId,
      courseId,
    );
    const tasks = await this.prisma.db.orm.public.Task.where({
      institutionId,
      sectionId,
      courseId,
    })
      .orderBy([(task) => task.dueAt.desc(), (task) => task.id.desc()])
      .include('submissions', (submissions) =>
        submissions.where({ studentMembershipId: membershipId }),
      )
      .select('id', 'title', 'description', 'dueAt')
      .all();
    return tasks.map((task) => {
      const submission = task.submissions[0];
      return {
        id: task.id,
        title: task.title,
        description: task.description,
        dueAt: task.dueAt,
        submission: submission
          ? toSubmissionView(submission, task.dueAt)
          : null,
      };
    });
  }

  async submitTask(
    institutionId: string,
    membershipId: string,
    taskId: string,
    input: { text: string | null; url: string | null },
  ): Promise<void> {
    const task = await this.requireTask(institutionId, taskId);
    await this.access.requireStudent(
      institutionId,
      membershipId,
      task.sectionId,
      task.courseId,
    );
    const own = {
      institutionId,
      taskId: task.id,
      studentMembershipId: membershipId,
    };
    const content = { ...input, submittedAt: new Date() };
    // La condición va en el propio UPDATE: una entrega calificada no cambia
    // aunque la nota llegue a la vez que el reemplazo.
    const replaced = await this.prisma.db.orm.public.Submission.where(own)
      .where((submission) => submission.grade.isNull())
      .updateAndCount(content);
    if (replaced > 0) return;
    // Si ya existe, está calificada (o acaba de crearse): la unicidad da 409.
    await withUniqueConflict(
      () =>
        this.prisma.db.orm.public.Submission.select('id').create({
          ...own,
          ...content,
        }),
      'This submission can no longer be changed.',
    );
  }
}
