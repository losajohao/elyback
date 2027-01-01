#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/31d1ea87b7b6ecd5b6943c4f99998487ad56bf6f5ff52796d884d9ba107a2403/contract';
import endContract from '../../snapshots/31d1ea87b7b6ecd5b6943c4f99998487ad56bf6f5ff52796d884d9ba107a2403/contract.json' with { type: 'json' };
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
          checkExpression('institutions_name_nonblank_00a4830a', sql`btrim(name) <> ''`),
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
          col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('full_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'users_email_valid_53c850ab',
            sql`email IS NULL OR (email = lower(email) AND email <> '' AND email !~ '[[:space:]]')`,
          ),
          checkExpression('users_full_name_nonblank_e6459bf9', sql`btrim(full_name) <> ''`),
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
          name: 'memberships_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'restrict',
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
      this.enableRowLevelSecurity({ schema: 'public', table: 'institutions' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'membership_roles' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'memberships' }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'users' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
