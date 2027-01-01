import { Injectable } from '@nestjs/common';
import { ManagementRepository } from '../institutions/management.repository.js';
import { CreateInstitutionDto } from './dto/create-institution.dto.js';

@Injectable()
export class PlatformService {
  constructor(private readonly management: ManagementRepository) {}

  async createInstitution(input: CreateInstitutionDto) {
    const created = await this.management.createInstitution(input);
    return {
      institutionId: created.institutionId,
      adminMembershipId: created.membershipId,
      linkedExistingUser: created.linkedExistingUser,
    };
  }

  listInstitutions() {
    return this.management.listInstitutions();
  }
}
