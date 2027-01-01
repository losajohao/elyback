#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/478e9f7df0e5a2806c241705f781d76a46436efc33098c97dcebc08ac0e3dc12/contract';
import startContract from '../../snapshots/478e9f7df0e5a2806c241705f781d76a46436efc33098c97dcebc08ac0e3dc12/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a6eef78d1edcc9ae63f6cf8bb3ec78e62d3c1b00b4912ccc5ec2b51b9349bbfa/contract';
import endContract from '../../snapshots/a6eef78d1edcc9ae63f6cf8bb3ec78e62d3c1b00b4912ccc5ec2b51b9349bbfa/contract.json' with { type: 'json' };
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
        table: 'academic_years',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('year', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('academic_years_year_range_54f8f1af', sql`year >= 2000 AND year <= 2100`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'courses',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('courses_name_nonblank_00a4830a', sql`btrim(name) <> ''`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'enrollments',
        columns: [
          col('academic_year_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('section_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('student_membership_id', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'grades',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('grades_name_nonblank_00a4830a', sql`btrim(name) <> ''`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'sections',
        columns: [
          col('academic_year_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('grade_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('sections_name_nonblank_00a4830a', sql`btrim(name) <> ''`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'teaching_assignments',
        columns: [
          col('course_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('section_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teacher_membership_id', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'academic_years',
        constraint: 'academic_years_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'academic_years',
        constraint: 'academic_years_institution_id_year_key',
        columns: ['institution_id', 'year'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'courses',
        constraint: 'courses_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'courses',
        constraint: 'courses_institution_id_name_key',
        columns: ['institution_id', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'enrollments',
        constraint: 'enrollments_institution_id_academic_year_id_student_membership_',
        columns: ['institution_id', 'academic_year_id', 'student_membership_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'enrollments',
        constraint: 'enrollments_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'grades',
        constraint: 'grades_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'grades',
        constraint: 'grades_institution_id_name_key',
        columns: ['institution_id', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'sections',
        constraint: 'sections_institution_id_academic_year_id_grade_id_name_key',
        columns: ['institution_id', 'academic_year_id', 'grade_id', 'name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'sections',
        constraint: 'sections_institution_id_academic_year_id_id_key',
        columns: ['institution_id', 'academic_year_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'sections',
        constraint: 'sections_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'teaching_assignments',
        constraint: 'teaching_assignments_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'teaching_assignments',
        constraint: 'teaching_assignments_institution_id_section_id_course_id_teache',
        columns: ['institution_id', 'section_id', 'course_id', 'teacher_membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'enrollments',
        index: 'enrollments_institution_id_academic_year_id_idx_5296c406',
        columns: ['institution_id', 'academic_year_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'enrollments',
        index: 'enrollments_institution_id_academic_year_id_section_id_df4bd78d',
        columns: ['institution_id', 'academic_year_id', 'section_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'enrollments',
        index: 'enrollments_institution_id_student_membership_id_idx_c95af831',
        columns: ['institution_id', 'student_membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sections',
        index: 'sections_institution_id_academic_year_id_idx_5296c406',
        columns: ['institution_id', 'academic_year_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sections',
        index: 'sections_institution_id_grade_id_idx_3418d721',
        columns: ['institution_id', 'grade_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'teaching_assignments',
        index: 'teaching_assignments_institution_id_course_id_idx_6d93cc5c',
        columns: ['institution_id', 'course_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'teaching_assignments',
        index: 'teaching_assignments_institution_id_section_id_idx_73739b17',
        columns: ['institution_id', 'section_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'teaching_assignments',
        index: 'teaching_assignments_institution_id_teacher_membership_b4b4ba79',
        columns: ['institution_id', 'teacher_membership_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'academic_years',
        foreignKey: {
          name: 'academic_years_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'courses',
        foreignKey: {
          name: 'courses_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'enrollments',
        foreignKey: {
          name: 'enrollments_institution_id_academic_year_id_fkey',
          columns: ['institution_id', 'academic_year_id'],
          references: {
            schema: 'public',
            table: 'academic_years',
            columns: ['institution_id', 'id'],
          },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'enrollments',
        foreignKey: {
          name: 'enrollments_institution_id_academic_year_id_section_id_fkey',
          columns: ['institution_id', 'academic_year_id', 'section_id'],
          references: {
            schema: 'public',
            table: 'sections',
            columns: ['institution_id', 'academic_year_id', 'id'],
          },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'enrollments',
        foreignKey: {
          name: 'enrollments_institution_id_student_membership_id_fkey',
          columns: ['institution_id', 'student_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'enrollments',
        foreignKey: {
          name: 'enrollments_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'grades',
        foreignKey: {
          name: 'grades_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sections',
        foreignKey: {
          name: 'sections_institution_id_academic_year_id_fkey',
          columns: ['institution_id', 'academic_year_id'],
          references: {
            schema: 'public',
            table: 'academic_years',
            columns: ['institution_id', 'id'],
          },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sections',
        foreignKey: {
          name: 'sections_institution_id_grade_id_fkey',
          columns: ['institution_id', 'grade_id'],
          references: { schema: 'public', table: 'grades', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sections',
        foreignKey: {
          name: 'sections_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'teaching_assignments',
        foreignKey: {
          name: 'teaching_assignments_institution_id_course_id_fkey',
          columns: ['institution_id', 'course_id'],
          references: { schema: 'public', table: 'courses', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'teaching_assignments',
        foreignKey: {
          name: 'teaching_assignments_institution_id_section_id_fkey',
          columns: ['institution_id', 'section_id'],
          references: { schema: 'public', table: 'sections', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'teaching_assignments',
        foreignKey: {
          name: 'teaching_assignments_institution_id_teacher_membership_id_fkey',
          columns: ['institution_id', 'teacher_membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'teaching_assignments',
        foreignKey: {
          name: 'teaching_assignments_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'academic_years' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'courses' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'enrollments' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'grades' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'sections' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'teaching_assignments' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
