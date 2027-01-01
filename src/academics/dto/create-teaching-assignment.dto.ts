import { IsUUID } from 'class-validator';

export class CreateTeachingAssignmentDto {
  @IsUUID()
  courseId!: string;

  @IsUUID()
  membershipId!: string;
}
