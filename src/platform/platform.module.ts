import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InstitutionsModule } from '../institutions/institutions.module.js';
import { PlatformController } from './platform.controller.js';
import { PlatformRepository } from './platform.repository.js';
import { PlatformService } from './platform.service.js';

@Module({
  imports: [AuthModule, InstitutionsModule],
  controllers: [PlatformController],
  providers: [PlatformRepository, PlatformService],
})
export class PlatformModule {}
