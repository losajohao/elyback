import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateTaskDto } from './dto/create-task.dto.js';
import type { GradeSubmissionDto } from './dto/grade-submission.dto.js';
import type { SubmitTaskDto } from './dto/submit-task.dto.js';
import { TasksRepository } from './tasks.repository.js';

/** Un texto en blanco equivale a no enviarlo. */
function optionalText(value: string | undefined): string | null {
  return value && value.trim().length > 0 ? value : null;
}

@Injectable()
export class TasksService {
  constructor(private readonly tasks: TasksRepository) {}

  createTask(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
    input: CreateTaskDto,
  ) {
    const dueAt = new Date(input.dueAt);
    if (!(dueAt.getTime() > Date.now())) {
      throw new BadRequestException('The due date must be in the future.');
    }
    return this.tasks.createTask(institutionId, userId, sectionId, courseId, {
      title: input.title,
      description: optionalText(input.description),
      dueAt,
    });
  }

  listTeacherTasks(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    return this.tasks.listTeacherTasks(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
  }

  listTaskSubmissions(institutionId: string, userId: string, taskId: string) {
    return this.tasks.listTaskSubmissions(institutionId, userId, taskId);
  }

  async gradeSubmission(
    institutionId: string,
    userId: string,
    submissionId: string,
    input: GradeSubmissionDto,
  ): Promise<void> {
    await this.tasks.gradeSubmission(institutionId, userId, submissionId, {
      grade: input.grade,
      feedback: optionalText(input.feedback),
      submittedAt: new Date(input.submittedAt),
    });
  }

  listStudentTasks(
    institutionId: string,
    membershipId: string,
    sectionId: string,
    courseId: string,
  ) {
    return this.tasks.listStudentTasks(
      institutionId,
      membershipId,
      sectionId,
      courseId,
    );
  }

  async submitTask(
    institutionId: string,
    membershipId: string,
    taskId: string,
    input: SubmitTaskDto,
  ): Promise<void> {
    await this.tasks.submitTask(institutionId, membershipId, taskId, {
      text: optionalText(input.text),
      url: input.url ?? null,
    });
  }
}
