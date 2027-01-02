import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InstitutionRoleGuard } from '../auth/auth.guards.js';
import { RequireInstitutionRole } from '../auth/auth.decorators.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { CreateTeacherDto } from './dto/create-teacher.dto.js';
import { ResetStudentPasswordDto } from './dto/reset-student-password.dto.js';
import { InstitutionsService } from './institutions.service.js';

@Controller('institutions/:institutionId')
@UseGuards(InstitutionRoleGuard)
export class InstitutionsController {
  constructor(private readonly institutions: InstitutionsService) {}

  @Post('teachers')
  @RequireInstitutionRole('admin')
  @Header('Cache-Control', 'no-store')
  createTeacher(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Body() input: CreateTeacherDto,
  ) {
    return this.institutions.createTeacher(institutionId, input);
  }

  @Get('teachers')
  @RequireInstitutionRole('admin')
  listTeachers(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
  ) {
    return this.institutions.listTeachers(institutionId);
  }

  @Post('students')
  @RequireInstitutionRole('admin')
  @Header('Cache-Control', 'no-store')
  createStudent(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Body() input: CreateStudentDto,
  ) {
    return this.institutions.createStudent(institutionId, input);
  }

  @Get('students')
  @RequireInstitutionRole('admin')
  listStudents(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
  ) {
    return this.institutions.listStudents(institutionId);
  }

  @Post('students/:membershipId/password')
  @RequireInstitutionRole('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  async resetStudentPassword(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('membershipId', new ParseUUIDPipe()) membershipId: string,
    @Body() input: ResetStudentPasswordDto,
  ): Promise<void> {
    await this.institutions.resetStudentPassword(
      institutionId,
      membershipId,
      input,
    );
  }
}
