import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ContentController } from './content.controller.js';
import { ContentRepository } from './content.repository.js';
import { ContentService } from './content.service.js';
import { CourseAccessRepository } from './course-access.repository.js';

@Module({
  imports: [AuthModule],
  controllers: [ContentController],
  providers: [ContentRepository, ContentService, CourseAccessRepository],
  exports: [CourseAccessRepository],
})
export class ContentModule {}
