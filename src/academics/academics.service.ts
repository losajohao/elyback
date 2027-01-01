import { Injectable } from '@nestjs/common';
import { AcademicsRepository } from './academics.repository.js';

@Injectable()
export class AcademicsService {
  constructor(private readonly academics: AcademicsRepository) {}

  createAcademicYear(institutionId: string, year: number) {
    return this.academics.createAcademicYear(institutionId, year);
  }
  listAcademicYears(institutionId: string) {
    return this.academics.listAcademicYears(institutionId);
  }
  createGrade(
    institutionId: string,
    input: { name: string; position: number },
  ) {
    return this.academics.createGrade(institutionId, input);
  }
  listGrades(institutionId: string) {
    return this.academics.listGrades(institutionId);
  }
  createCourse(institutionId: string, name: string) {
    return this.academics.createCourse(institutionId, name);
  }
  listCourses(institutionId: string) {
    return this.academics.listCourses(institutionId);
  }
  createSection(
    institutionId: string,
    input: { academicYearId: string; gradeId: string; name: string },
  ) {
    return this.academics.createSection(institutionId, input);
  }
  listSections(institutionId: string, academicYearId: string) {
    return this.academics.listSections(institutionId, academicYearId);
  }
  createAssignment(
    institutionId: string,
    sectionId: string,
    input: { courseId: string; membershipId: string },
  ) {
    return this.academics.createAssignment(institutionId, sectionId, input);
  }
  listSectionAssignments(institutionId: string, sectionId: string) {
    return this.academics.listSectionAssignments(institutionId, sectionId);
  }
  createEnrollment(
    institutionId: string,
    sectionId: string,
    membershipId: string,
  ) {
    return this.academics.createEnrollment(
      institutionId,
      sectionId,
      membershipId,
    );
  }
  listSectionEnrollments(institutionId: string, sectionId: string) {
    return this.academics.listSectionEnrollments(institutionId, sectionId);
  }
  listTeacherAssignments(institutionId: string, userId: string) {
    return this.academics.listTeacherAssignments(institutionId, userId);
  }
  listTeacherSectionStudents(
    institutionId: string,
    userId: string,
    sectionId: string,
  ) {
    return this.academics.listTeacherSectionStudents(
      institutionId,
      userId,
      sectionId,
    );
  }
  listStudentEnrollments(institutionId: string, membershipId: string) {
    return this.academics.listStudentEnrollments(institutionId, membershipId);
  }
}
