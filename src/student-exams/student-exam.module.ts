import { Module } from '@nestjs/common';
import { StudentExamController } from './student-exam.controller';
import { StudentExamService } from './student-exam.service';
@Module({ controllers: [StudentExamController], providers: [StudentExamService] })
export class StudentExamModule {}