import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  InstitutionRoleGuard,
  StudentSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth.guards.js';
import { RequireInstitutionRole } from '../auth/auth.decorators.js';
import { AcademicsService } from './academics.service.js';
import { CreateAcademicYearDto } from './dto/create-academic-year.dto.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto.js';
import { CreateGradeDto } from './dto/create-grade.dto.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { CreateTeachingAssignmentDto } from './dto/create-teaching-assignment.dto.js';
import { ListSectionsQueryDto } from './dto/list-sections-query.dto.js';

@Controller('institutions/:institutionId')
@UseGuards(InstitutionRoleGuard)
export class AcademicsController {
  constructor(private readonly academics: AcademicsService) {}

  @Post('academic-years')
  @RequireInstitutionRole('admin')
  createAcademicYear(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateAcademicYearDto,
  ) {
    return this.academics.createAcademicYear(id, dto.year);
  }
  @Get('academic-years')
  @RequireInstitutionRole('admin')
  listAcademicYears(@Param('institutionId', new ParseUUIDPipe()) id: string) {
    return this.academics.listAcademicYears(id);
  }
  @Post('grades')
  @RequireInstitutionRole('admin')
  createGrade(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateGradeDto,
  ) {
    return this.academics.createGrade(id, dto);
  }
  @Get('grades')
  @RequireInstitutionRole('admin')
  listGrades(@Param('institutionId', new ParseUUIDPipe()) id: string) {
    return this.academics.listGrades(id);
  }
  @Post('courses')
  @RequireInstitutionRole('admin')
  createCourse(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateCourseDto,
  ) {
    return this.academics.createCourse(id, dto.name);
  }
  @Get('courses')
  @RequireInstitutionRole('admin')
  listCourses(@Param('institutionId', new ParseUUIDPipe()) id: string) {
    return this.academics.listCourses(id);
  }
  @Post('sections')
  @RequireInstitutionRole('admin')
  createSection(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateSectionDto,
  ) {
    return this.academics.createSection(id, dto);
  }
  @Get('sections')
  @RequireInstitutionRole('admin')
  listSections(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Query() query: ListSectionsQueryDto,
  ) {
    return this.academics.listSections(id, query.academicYearId);
  }
  @Post('sections/:sectionId/assignments')
  @RequireInstitutionRole('admin')
  createAssignment(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Body() dto: CreateTeachingAssignmentDto,
  ) {
    return this.academics.createAssignment(id, sectionId, dto);
  }
  @Get('sections/:sectionId/assignments')
  @RequireInstitutionRole('admin')
  listAssignments(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
  ) {
    return this.academics.listSectionAssignments(id, sectionId);
  }
  @Post('sections/:sectionId/enrollments')
  @RequireInstitutionRole('admin')
  createEnrollment(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Body() dto: CreateEnrollmentDto,
  ) {
    return this.academics.createEnrollment(id, sectionId, dto.membershipId);
  }
  @Get('sections/:sectionId/enrollments')
  @RequireInstitutionRole('admin')
  listEnrollments(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
  ) {
    return this.academics.listSectionEnrollments(id, sectionId);
  }
  @Get('teaching/assignments')
  @RequireInstitutionRole('teacher')
  listTeacherAssignments(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.academics.listTeacherAssignments(id, request.user!.id);
  }
  @Get('teaching/sections/:sectionId/students')
  @RequireInstitutionRole('teacher')
  listTeacherStudents(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.academics.listTeacherSectionStudents(
      id,
      request.user!.id,
      sectionId,
    );
  }
  @Get('learning/enrollments')
  @RequireInstitutionRole('student')
  @UseGuards(StudentSessionGuard)
  listStudentEnrollments(
    @Param('institutionId', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.academics.listStudentEnrollments(
      id,
      request.user!.institution!.membershipId,
    );
  }
}
