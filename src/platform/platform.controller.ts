import { Body, Controller, Get, Header, Post, UseGuards } from '@nestjs/common';
import { PlatformAdminGuard } from '../auth/auth.guards.js';
import { CreateInstitutionDto } from './dto/create-institution.dto.js';
import { PlatformService } from './platform.service.js';

@Controller('platform')
@UseGuards(PlatformAdminGuard)
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Post('institutions')
  @Header('Cache-Control', 'no-store')
  createInstitution(@Body() input: CreateInstitutionDto) {
    return this.platform.createInstitution(input);
  }

  @Get('institutions')
  listInstitutions() {
    return this.platform.listInstitutions();
  }
}
