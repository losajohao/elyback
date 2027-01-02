import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  InstitutionRoleGuard,
  StudentSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth.guards.js';
import { RequireInstitutionRole } from '../auth/auth.decorators.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { GradeSubmissionDto } from './dto/grade-submission.dto.js';
import { SubmitTaskDto } from './dto/submit-task.dto.js';
import { TasksService } from './tasks.service.js';

@Controller('institutions/:institutionId')
@UseGuards(InstitutionRoleGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post('teaching/sections/:sectionId/courses/:courseId/tasks')
  @RequireInstitutionRole('teacher')
  createTask(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Body() dto: CreateTaskDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasks.createTask(
      institutionId,
      request.user!.id,
      sectionId,
      courseId,
      dto,
    );
  }

  @Get('teaching/sections/:sectionId/courses/:courseId/tasks')
  @RequireInstitutionRole('teacher')
  listTeacherTasks(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasks.listTeacherTasks(
      institutionId,
      request.user!.id,
      sectionId,
      courseId,
    );
  }

  @Get('teaching/tasks/:taskId/submissions')
  @RequireInstitutionRole('teacher')
  listTaskSubmissions(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasks.listTaskSubmissions(
      institutionId,
      request.user!.id,
      taskId,
    );
  }

  @Put('teaching/submissions/:submissionId/grade')
  @RequireInstitutionRole('teacher')
  @HttpCode(HttpStatus.NO_CONTENT)
  async gradeSubmission(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('submissionId', new ParseUUIDPipe()) submissionId: string,
    @Body() dto: GradeSubmissionDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.tasks.gradeSubmission(
      institutionId,
      request.user!.id,
      submissionId,
      dto,
    );
  }

  @Get('learning/sections/:sectionId/courses/:courseId/tasks')
  @RequireInstitutionRole('student')
  @UseGuards(StudentSessionGuard)
  listStudentTasks(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.tasks.listStudentTasks(
      institutionId,
      request.user!.institution!.membershipId,
      sectionId,
      courseId,
    );
  }

  @Put('learning/tasks/:taskId/submission')
  @RequireInstitutionRole('student')
  @UseGuards(StudentSessionGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async submitTask(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Body() dto: SubmitTaskDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.tasks.submitTask(
      institutionId,
      request.user!.institution!.membershipId,
      taskId,
      dto,
    );
  }
}
