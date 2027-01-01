import { Injectable } from '@nestjs/common';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { CreateTeacherDto } from './dto/create-teacher.dto.js';
import { ManagementRepository } from './management.repository.js';

@Injectable()
export class InstitutionsService {
  constructor(private readonly management: ManagementRepository) {}

  async createTeacher(institutionId: string, input: CreateTeacherDto) {
    const created = await this.management.createTeacher(institutionId, input);
    return {
      membershipId: created.membershipId,
      linkedExistingUser: created.linkedExistingUser,
    };
  }

  listTeachers(institutionId: string) {
    return this.management.listTeachers(institutionId);
  }

  createStudent(institutionId: string, input: CreateStudentDto) {
    return this.management.createStudent(institutionId, input);
  }

  listStudents(institutionId: string) {
    return this.management.listStudents(institutionId);
  }
}
