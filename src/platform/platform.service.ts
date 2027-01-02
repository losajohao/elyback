import { Injectable } from '@nestjs/common';
import { hashPassword } from '../auth/password-hasher.js';
import { ManagementRepository } from '../institutions/management.repository.js';
import { CreateInstitutionDto } from './dto/create-institution.dto.js';
import { ResetStaffPasswordDto } from './dto/reset-staff-password.dto.js';
import { PlatformRepository } from './platform.repository.js';

@Injectable()
export class PlatformService {
  constructor(
    private readonly management: ManagementRepository,
    private readonly repository: PlatformRepository,
  ) {}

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

  async resetStaffPassword(input: ResetStaffPasswordDto): Promise<void> {
    const passwordHash = await hashPassword(input.newPassword);
    await this.repository.resetStaffPassword(
      input.email.toLowerCase(),
      passwordHash,
    );
  }
}
