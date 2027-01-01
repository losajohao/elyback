import { IsUUID } from 'class-validator';

export class CreateEnrollmentDto {
  @IsUUID()
  membershipId!: string;
}
