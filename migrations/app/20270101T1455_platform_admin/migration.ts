#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/478e9f7df0e5a2806c241705f781d76a46436efc33098c97dcebc08ac0e3dc12/contract';
import endContract from '../../snapshots/478e9f7df0e5a2806c241705f781d76a46436efc33098c97dcebc08ac0e3dc12/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9515e6754b07410b7c84fe566d7b8224f65cdc2e853b24bafec042c029264194/contract';
import startContract from '../../snapshots/9515e6754b07410b7c84fe566d7b8224f65cdc2e853b24bafec042c029264194/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('is_platform_admin', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
