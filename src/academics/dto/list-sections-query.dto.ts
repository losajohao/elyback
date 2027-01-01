import { IsUUID } from 'class-validator';

export class ListSectionsQueryDto {
  @IsUUID()
  academicYearId!: string;
}
