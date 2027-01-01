import { Injectable } from '@nestjs/common';
import {
  ContentRepository,
  type MaterialInput,
  type TopicInput,
} from './content.repository.js';

@Injectable()
export class ContentService {
  constructor(private readonly content: ContentRepository) {}

  createTopic(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
    input: TopicInput,
  ) {
    return this.content.createTopic(
      institutionId,
      userId,
      sectionId,
      courseId,
      input,
    );
  }

  listTeacherTopics(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    return this.content.listTeacherTopics(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
  }

  createMaterial(
    institutionId: string,
    userId: string,
    topicId: string,
    input: MaterialInput,
  ) {
    return this.content.createMaterial(institutionId, userId, topicId, input);
  }

  listTeacherMaterials(institutionId: string, userId: string, topicId: string) {
    return this.content.listTeacherMaterials(institutionId, userId, topicId);
  }

  listStudentTopics(
    institutionId: string,
    membershipId: string,
    sectionId: string,
    courseId: string,
  ) {
    return this.content.listStudentTopics(
      institutionId,
      membershipId,
      sectionId,
      courseId,
    );
  }
}
