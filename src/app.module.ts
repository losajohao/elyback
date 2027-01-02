import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { InstitutionsModule } from './institutions/institutions.module.js';
import { PlatformModule } from './platform/platform.module.js';
import { AcademicsModule } from './academics/academics.module.js';
import { ContentModule } from './content/content.module.js';
import { TasksModule } from './tasks/tasks.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PlatformModule,
    InstitutionsModule,
    AcademicsModule,
    ContentModule,
    TasksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
