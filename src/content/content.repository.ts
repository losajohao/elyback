import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { withUniqueConflict } from '../common/unique-conflict.js';
import { CourseAccessRepository } from './course-access.repository.js';

export interface TopicInput {
  title: string;
  description?: string;
  position: number;
}

export interface MaterialInput {
  title: string;
  text?: string;
  url?: string;
  position: number;
}

@Injectable()
export class ContentRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CourseAccessRepository,
  ) {}

  async createTopic(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
    input: TopicInput,
  ) {
    const teacherMembershipId = await this.access.requireTeacher(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
    return withUniqueConflict(() =>
      this.prisma.db.orm.public.Topic.create({
        institutionId,
        sectionId,
        courseId,
        teacherMembershipId,
        ...input,
      }),
    );
  }

  async listTeacherTopics(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    await this.access.requireTeacher(
      institutionId,
      userId,
      sectionId,
      courseId,
    );
    return this.prisma.db.orm.public.Topic.where({
      institutionId,
      sectionId,
      courseId,
    })
      .orderBy([
        (topic) => topic.position.asc(),
        (topic) => topic.createdAt.asc(),
        (topic) => topic.id.asc(),
      ])
      .select('id', 'title', 'description', 'position', 'createdAt')
      .all();
  }

  private async requireTeacherTopic(
    institutionId: string,
    userId: string,
    topicId: string,
  ) {
    const topic = await this.prisma.db.orm.public.Topic.where({
      institutionId,
      id: topicId,
    })
      .select('id', 'sectionId', 'courseId')
      .first();
    if (!topic) throw new NotFoundException();
    const teacherMembershipId = await this.access.requireTeacher(
      institutionId,
      userId,
      topic.sectionId,
      topic.courseId,
    );
    return { topic, teacherMembershipId };
  }

  async createMaterial(
    institutionId: string,
    userId: string,
    topicId: string,
    input: MaterialInput,
  ) {
    const { topic, teacherMembershipId } = await this.requireTeacherTopic(
      institutionId,
      userId,
      topicId,
    );
    return withUniqueConflict(() =>
      this.prisma.db.orm.public.Material.create({
        institutionId,
        topicId: topic.id,
        teacherMembershipId,
        ...input,
      }),
    );
  }

  async listTeacherMaterials(
    institutionId: string,
    userId: string,
    topicId: string,
  ) {
    const { topic } = await this.requireTeacherTopic(
      institutionId,
      userId,
      topicId,
    );
    return this.prisma.db.orm.public.Material.where({
      institutionId,
      topicId: topic.id,
    })
      .orderBy([
        (material) => material.position.asc(),
        (material) => material.createdAt.asc(),
        (material) => material.id.asc(),
      ])
      .select('id', 'title', 'text', 'url', 'position', 'createdAt')
      .all();
  }

  async listStudentTopics(
    institutionId: string,
    membershipId: string,
    sectionId: string,
    courseId: string,
  ) {
    await this.access.requireStudent(
      institutionId,
      membershipId,
      sectionId,
      courseId,
    );

    const topics = await this.prisma.db.orm.public.Topic.where({
      institutionId,
      sectionId,
      courseId,
    })
      .orderBy([
        (topic) => topic.position.asc(),
        (topic) => topic.createdAt.asc(),
        (topic) => topic.id.asc(),
      ])
      .include('materials', (materials) =>
        materials
          .orderBy([
            (material) => material.position.asc(),
            (material) => material.createdAt.asc(),
            (material) => material.id.asc(),
          ])
          .select('id', 'title', 'text', 'url', 'position'),
      )
      .select('id', 'title', 'description', 'position')
      .all();
    return topics.map((topic) => ({
      id: topic.id,
      title: topic.title,
      description: topic.description,
      position: topic.position,
      materials: topic.materials.map((material) => ({
        id: material.id,
        title: material.title,
        text: material.text,
        url: material.url,
        position: material.position,
      })),
    }));
  }
}
