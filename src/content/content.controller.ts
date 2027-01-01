import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  InstitutionRoleGuard,
  StudentSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth.guards.js';
import { RequireInstitutionRole } from '../auth/auth.decorators.js';
import { ContentService } from './content.service.js';
import { CreateMaterialDto } from './dto/create-material.dto.js';
import { CreateTopicDto } from './dto/create-topic.dto.js';

@Controller('institutions/:institutionId')
@UseGuards(InstitutionRoleGuard)
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Post('teaching/sections/:sectionId/courses/:courseId/topics')
  @RequireInstitutionRole('teacher')
  createTopic(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Body() dto: CreateTopicDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.createTopic(
      institutionId,
      request.user!.id,
      sectionId,
      courseId,
      dto,
    );
  }

  @Get('teaching/sections/:sectionId/courses/:courseId/topics')
  @RequireInstitutionRole('teacher')
  listTeacherTopics(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.listTeacherTopics(
      institutionId,
      request.user!.id,
      sectionId,
      courseId,
    );
  }

  @Post('teaching/topics/:topicId/materials')
  @RequireInstitutionRole('teacher')
  createMaterial(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Body() dto: CreateMaterialDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.createMaterial(
      institutionId,
      request.user!.id,
      topicId,
      dto,
    );
  }

  @Get('teaching/topics/:topicId/materials')
  @RequireInstitutionRole('teacher')
  listTeacherMaterials(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('topicId', new ParseUUIDPipe()) topicId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.listTeacherMaterials(
      institutionId,
      request.user!.id,
      topicId,
    );
  }

  @Get('learning/sections/:sectionId/courses/:courseId/topics')
  @RequireInstitutionRole('student')
  @UseGuards(StudentSessionGuard)
  listStudentTopics(
    @Param('institutionId', new ParseUUIDPipe()) institutionId: string,
    @Param('sectionId', new ParseUUIDPipe()) sectionId: string,
    @Param('courseId', new ParseUUIDPipe()) courseId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.content.listStudentTopics(
      institutionId,
      request.user!.institution!.membershipId,
      sectionId,
      courseId,
    );
  }
}
