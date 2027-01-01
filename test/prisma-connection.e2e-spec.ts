import { Test, TestingModule } from '@nestjs/testing';
import { db } from '../src/prisma/db.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Requiere TEST_DATABASE_URL validada por setup-e2e.ts. Solo ejecuta SELECT 1.
describe('Conexión de Prisma con PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [PrismaModule],
    }).compile();
    await moduleRef.init();
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('consulta PostgreSQL con la instancia compartida y la cierra', async () => {
    const prisma = moduleRef.get(PrismaService);
    expect(prisma.db).toBe(db);

    await prisma.checkConnection();
    await moduleRef.close();

    await expect(prisma.checkConnection()).rejects.toThrow(/closed/);
  }, 30_000);
});
