import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InstitutionRoleGuard } from '../auth/auth.guards.js';
import { RequireInstitutionRole } from '../auth/auth.decorators.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { CreateTeacherDto } from './dto/create-teacher.dto.js';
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
}
