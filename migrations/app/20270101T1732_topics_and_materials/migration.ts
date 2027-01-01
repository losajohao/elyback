#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/674da55a41b95fcd8a403a4e906d4fd09c612ddcd5f102b66c13db7f44428a32/contract';
import endContract from '../../snapshots/674da55a41b95fcd8a403a4e906d4fd09c612ddcd5f102b66c13db7f44428a32/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a6eef78d1edcc9ae63f6cf8bb3ec78e62d3c1b00b4912ccc5ec2b51b9349bbfa/contract';
import startContract from '../../snapshots/a6eef78d1edcc9ae63f6cf8bb3ec78e62d3c1b00b4912ccc5ec2b51b9349bbfa/contract.json' with { type: 'json' };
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
        table: 'materials',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('teacher_membership_id', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('topic_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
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
            'materials_content_required_05cd54c1',
            sql`nullif(btrim(text), '') IS NOT NULL OR url IS NOT NULL`,
          ),
          checkExpression('materials_title_nonblank_2490964a', sql`btrim(title) <> ''`),
          checkExpression('materials_url_http_49a4441a', sql`url IS NULL OR url ~* '^https?://'`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'topics',
        columns: [
          col('course_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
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
          checkExpression('topics_title_nonblank_2490964a', sql`btrim(title) <> ''`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'materials',
        constraint: 'materials_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'topics',
        constraint: 'topics_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'materials',
        index: 'materials_institution_id_teacher_membership_id_idx_b4b4ba79',
        columns: ['institution_id', 'teacher_membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'materials',
        index: 'materials_institution_id_topic_id_idx_ebdff302',
        columns: ['institution_id', 'topic_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'topics',
        index: 'topics_institution_id_course_id_idx_6d93cc5c',
        columns: ['institution_id', 'course_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'topics',
        index: 'topics_institution_id_section_id_idx_73739b17',
        columns: ['institution_id', 'section_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'topics',
        index: 'topics_institution_id_teacher_membership_id_idx_b4b4ba79',
        columns: ['institution_id', 'teacher_membership_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'materials',
        foreignKey: {
          name: 'materials_institution_id_teacher_membership_id_fkey',
          columns: ['institution_id', 'teacher_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'materials',
        foreignKey: {
          name: 'materials_institution_id_topic_id_fkey',
          columns: ['institution_id', 'topic_id'],
          references: { schema: 'public', table: 'topics', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'materials',
        foreignKey: {
          name: 'materials_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'topics',
        foreignKey: {
          name: 'topics_institution_id_course_id_fkey',
          columns: ['institution_id', 'course_id'],
          references: { schema: 'public', table: 'courses', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'topics',
        foreignKey: {
          name: 'topics_institution_id_section_id_fkey',
          columns: ['institution_id', 'section_id'],
          references: { schema: 'public', table: 'sections', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'topics',
        foreignKey: {
          name: 'topics_institution_id_teacher_membership_id_fkey',
          columns: ['institution_id', 'teacher_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'topics',
        foreignKey: {
          name: 'topics_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'materials' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'topics' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
