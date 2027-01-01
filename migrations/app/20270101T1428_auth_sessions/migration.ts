#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/31d1ea87b7b6ecd5b6943c4f99998487ad56bf6f5ff52796d884d9ba107a2403/contract';
import startContract from '../../snapshots/31d1ea87b7b6ecd5b6943c4f99998487ad56bf6f5ff52796d884d9ba107a2403/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9515e6754b07410b7c84fe566d7b8224f65cdc2e853b24bafec042c029264194/contract';
import endContract from '../../snapshots/9515e6754b07410b7c84fe566d7b8224f65cdc2e853b24bafec042c029264194/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'sessions',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('membership_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('token_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'memberships',
        column: col('username', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('password_hash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'memberships',
        constraint: 'memberships_username_valid_cb679793',
        expression: sql`username IS NULL OR (username = lower(username) AND username ~ '^[a-z0-9._-]{3,32}$')`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'memberships',
        constraint: 'memberships_institution_id_username_key',
        columns: ['institution_id', 'username'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'sessions',
        constraint: 'sessions_token_hash_key',
        columns: ['token_hash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_membership_id_idx_01435d73',
        columns: ['membership_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sessions',
        index: 'sessions_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sessions',
        foreignKey: {
          name: 'sessions_membership_id_fkey',
          columns: ['membership_id'],
          references: { schema: 'public', table: 'memberships', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sessions',
        foreignKey: {
          name: 'sessions_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'sessions' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
