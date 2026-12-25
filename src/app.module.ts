import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { TenantModule } from './tenants/tenant.module';
import { InvitationModule } from './invitations/invitation.module';
import { SecurityModule } from './security/security.module';
import { AcademicModule } from './academic/academic.module';
import { ExaminationModule } from './examinations/examination.module';
import { QuestionModule } from './questions/question.module';
import { PaperModule } from './papers/paper.module';
import { StudentModule } from './students/student.module';
import { StudentExamModule } from './student-exams/student-exam.module';
import { MarkingModule } from './marking/marking.module';
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true, load: [configuration], validate: validateEnvironment }), DatabaseModule, SecurityModule, HealthModule, AuthModule, TenantModule, InvitationModule, AcademicModule, ExaminationModule, QuestionModule, PaperModule, StudentModule, StudentExamModule, MarkingModule], controllers: [AppController] })
export class AppModule {}
