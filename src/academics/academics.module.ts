import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsRepository } from './academics.repository.js';
import { AcademicsService } from './academics.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AcademicsController],
  providers: [AcademicsRepository, AcademicsService],
})
export class AcademicsModule {}
