import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { withUniqueConflict } from '../common/unique-conflict.js';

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
  constructor(private readonly prisma: PrismaService) {}

  private async teachingMembershipId(institutionId: string, userId: string) {
    const membership = await this.prisma.db.orm.public.Membership.where({
      institutionId,
      userId,
      status: 'active',
    })
      .where((candidate) =>
        candidate.roles.some((role) => role.role.eq('teacher')),
      )
      .select('id')
      .first();
    return membership?.id;
  }

  private async requireAssignment(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
  ) {
    const membershipId = await this.teachingMembershipId(institutionId, userId);
    if (!membershipId) throw new NotFoundException();
    const assignment = await this.prisma.db.orm.public.TeachingAssignment.where(
      { institutionId, sectionId, courseId, teacherMembershipId: membershipId },
    )
      .select('id')
      .first();
    if (!assignment) throw new NotFoundException();
    return membershipId;
  }

  async createTopic(
    institutionId: string,
    userId: string,
    sectionId: string,
    courseId: string,
    input: TopicInput,
  ) {
    const teacherMembershipId = await this.requireAssignment(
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
    await this.requireAssignment(institutionId, userId, sectionId, courseId);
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
    const teacherMembershipId = await this.requireAssignment(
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
    const course = await this.prisma.db.orm.public.Course.where({
      id: courseId,
      institutionId,
    })
      .select('id')
      .first();
    const enrollment = await this.prisma.db.orm.public.Enrollment.where({
      institutionId,
      sectionId,
      studentMembershipId: membershipId,
    })
      .select('id')
      .first();
    if (!course || !enrollment) throw new NotFoundException();

    const topics = await this.prisma.db.orm.public.Topic.where({
      institutionId,
      sectionId,
      courseId: course.id,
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
