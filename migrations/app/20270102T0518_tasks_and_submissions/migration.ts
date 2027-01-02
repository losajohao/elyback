#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/674da55a41b95fcd8a403a4e906d4fd09c612ddcd5f102b66c13db7f44428a32/contract';
import startContract from '../../snapshots/674da55a41b95fcd8a403a4e906d4fd09c612ddcd5f102b66c13db7f44428a32/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9813128f7f38d90ecbad463d28d6b431d2cb628431b11c68265fb59e13941c22/contract';
import endContract from '../../snapshots/9813128f7f38d90ecbad463d28d6b431d2cb628431b11c68265fb59e13941c22/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'submissions',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('feedback', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('grade', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('graded_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('graded_by_membership_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('student_membership_id', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('submitted_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('task_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'submissions_content_required_05cd54c1',
            sql`nullif(btrim(text), '') IS NOT NULL OR url IS NOT NULL`,
          ),
          checkExpression(
            'submissions_grade_complete_97bf3bda',
            sql`(grade IS NULL) = (graded_at IS NULL) AND (grade IS NULL) = (graded_by_membership_id IS NULL) AND (feedback IS NULL OR grade IS NOT NULL)`,
          ),
          checkExpression(
            'submissions_grade_range_b8f1bb87',
            sql`grade IS NULL OR (grade >= 0 AND grade <= 20)`,
          ),
          checkExpression('submissions_url_http_49a4441a', sql`url IS NULL OR url ~* '^https?://'`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'tasks',
        columns: [
          col('course_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('due_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('section_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teacher_membership_id', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('tasks_title_nonblank_2490964a', sql`btrim(title) <> ''`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'submissions',
        constraint: 'submissions_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'submissions',
        constraint: 'submissions_institution_id_task_id_student_membership_id_key',
        columns: ['institution_id', 'task_id', 'student_membership_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'tasks',
        constraint: 'tasks_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'submissions',
        index: 'submissions_institution_id_graded_by_membership_id_idx_66caeb43',
        columns: ['institution_id', 'graded_by_membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'submissions',
        index: 'submissions_institution_id_student_membership_id_idx_c95af831',
        columns: ['institution_id', 'student_membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'submissions',
        index: 'submissions_institution_id_task_id_idx_497704df',
        columns: ['institution_id', 'task_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_institution_id_course_id_idx_6d93cc5c',
        columns: ['institution_id', 'course_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_institution_id_section_id_idx_73739b17',
        columns: ['institution_id', 'section_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'tasks',
        index: 'tasks_institution_id_teacher_membership_id_idx_b4b4ba79',
        columns: ['institution_id', 'teacher_membership_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'submissions',
        foreignKey: {
          name: 'submissions_institution_id_graded_by_membership_id_fkey',
          columns: ['institution_id', 'graded_by_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'submissions',
        foreignKey: {
          name: 'submissions_institution_id_student_membership_id_fkey',
          columns: ['institution_id', 'student_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'submissions',
        foreignKey: {
          name: 'submissions_institution_id_task_id_fkey',
          columns: ['institution_id', 'task_id'],
          references: { schema: 'public', table: 'tasks', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'submissions',
        foreignKey: {
          name: 'submissions_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_institution_id_course_id_fkey',
          columns: ['institution_id', 'course_id'],
          references: { schema: 'public', table: 'courses', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_institution_id_section_id_fkey',
          columns: ['institution_id', 'section_id'],
          references: { schema: 'public', table: 'sections', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_institution_id_teacher_membership_id_fkey',
          columns: ['institution_id', 'teacher_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'tasks',
        foreignKey: {
          name: 'tasks_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'submissions' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'tasks' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
