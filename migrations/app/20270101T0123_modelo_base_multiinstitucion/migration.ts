#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/c626fa50044c53d42a0b444d01d07d14e02f1a66d1e829e2bb3b0856951d5bc1/contract';
import endContract from '../../snapshots/c626fa50044c53d42a0b444d01d07d14e02f1a66d1e829e2bb3b0856951d5bc1/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'institutions',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('active'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'institutions_slug_format_92711e74',
            sql`slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`,
          ),
          checkExpression(
            'institutions_status_check_697c26d8',
            sql`"status" IN ('active', 'suspended')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'membership_roles',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('membership_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['membership_id', 'role']),
          checkExpression(
            'membership_roles_role_check_5bc80386',
            sql`"role" IN ('admin', 'teacher', 'student')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'memberships',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('institution_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('active'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'memberships_status_check_697c26d8',
            sql`"status" IN ('active', 'suspended')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'users',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('full_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('is_platform_admin', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('users_email_lowercase_9b410a78', sql`email = lower(email)`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'institutions',
        constraint: 'institutions_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'memberships',
        constraint: 'memberships_institution_id_id_key',
        columns: ['institution_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'memberships',
        constraint: 'memberships_institution_id_user_id_key',
        columns: ['institution_id', 'user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'users',
        constraint: 'users_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'membership_roles',
        index: 'membership_roles_institution_id_membership_id_idx_ea1c09d7',
        columns: ['institution_id', 'membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'memberships',
        index: 'memberships_institution_id_idx_b4ae7447',
        columns: ['institution_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'memberships',
        index: 'memberships_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'membership_roles',
        foreignKey: {
          name: 'membership_roles_institution_id_membership_id_fkey',
          columns: ['institution_id', 'membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['institution_id', 'id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'memberships',
        foreignKey: {
          name: 'memberships_institution_id_fkey',
          columns: ['institution_id'],
          references: { schema: 'public', table: 'institutions', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'memberships',
        foreignKey: {
          name: 'memberships_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'institutions' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'membership_roles' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'memberships' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'users' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
