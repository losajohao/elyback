import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import type { db } from './db.js';

export type PrismaClient = typeof db;

export const PRISMA_CLIENT = Symbol('PRISMA_CLIENT');

/**
 * Punto de acceso único a Prisma ORM 8 para los módulos de NestJS.
 * La conexión es diferida: el pool se crea con la primera consulta.
 */
@Injectable()
export class PrismaService implements OnApplicationShutdown {
  constructor(@Inject(PRISMA_CLIENT) readonly db: PrismaClient) {}

  /** Ejecuta una consulta de solo lectura; rechaza si no hay conexión. */
  async checkConnection(): Promise<void> {
    // Prisma ORM has no connection health-check operation; this harmless probe stays in SQL.
    await this.db.query(
      this.db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: 'pg/int4@1' }).build(),
    );
  }

  /**
   * Se usa este hook, y no onModuleDestroy, porque NestJS lo invoca después de
   * cerrar el servidor HTTP: las peticiones en curso aún pueden consultar.
   */
  async onApplicationShutdown(): Promise<void> {
    await this.db.close();
  }
}
