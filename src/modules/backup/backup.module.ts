import { Module } from '@nestjs/common';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import { AwsModule } from '../aws/aws.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BackupLog } from './entities/backup-log.entity';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [AwsModule, TypeOrmModule.forFeature([BackupLog]), ScheduleModule.forRoot()],
  controllers: [BackupController],
  providers: [BackupService],
  exports: [BackupService],
})
export class BackupModule {}