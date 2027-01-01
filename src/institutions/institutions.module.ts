import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InstitutionsController } from './institutions.controller.js';
import { InstitutionsService } from './institutions.service.js';
import { ManagementRepository } from './management.repository.js';

@Module({
  imports: [AuthModule],
  controllers: [InstitutionsController],
  providers: [ManagementRepository, InstitutionsService],
  exports: [ManagementRepository],
})
export class InstitutionsModule {}
