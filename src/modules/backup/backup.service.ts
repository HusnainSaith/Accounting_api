import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AwsService } from '../aws/aws.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BackupLog, BackupType, BackupStatus } from './entities/backup-log.entity';
import { Cron, CronExpression } from '@nestjs/schedule';
import { exec } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(
    private configService: ConfigService,
    private awsService: AwsService,
    @InjectRepository(BackupLog)
    private backupLogRepository: Repository<BackupLog>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async createDatabaseBackup() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${timestamp}.sql`;
    const tmpDir = os.tmpdir();
    const filePath = path.join(tmpDir, filename);

    const dbHost = this.configService.get('database.host') || this.configService.get('DATABASE_HOST');
    const dbPort = this.configService.get('database.port') || this.configService.get('DATABASE_PORT');
    const dbUser = this.configService.get('database.user') || this.configService.get('DATABASE_USER');
    const dbName = this.configService.get('database.database') || this.configService.get('DATABASE_NAME');
    const dbPassword = this.configService.get('database.password') || this.configService.get('DATABASE_PASSWORD');

    // Build pg_dump command
    const pgDumpCmd = `PGPASSWORD="${dbPassword}" pg_dump -h ${dbHost} -p ${dbPort} -U ${dbUser} -d ${dbName} -F p -f "${filePath}"`;

    try {
      await new Promise<void>((resolve, reject) => {
        exec(pgDumpCmd, (error, stdout, stderr) => {
          if (error) {
            this.logger.error(`pg_dump failed: ${stderr || error.message}`);
            return reject(error);
          }
          resolve();
        });
      });

      const fileBuffer = fs.readFileSync(filePath);
      const key = `backups/${filename}`;

      const uploadResult = await this.awsService.uploadFile(key, fileBuffer, 'application/sql');

      // Persist backup log (companyId unknown for automated backups, use null)
      const log = this.backupLogRepository.create({
        companyId: null as any,
        backupType: BackupType.AUTOMATIC,
        backupLocation: uploadResult.Location || key,
        backupSize: fileBuffer.length,
        status: BackupStatus.SUCCESS,
      });

      await this.backupLogRepository.save(log);

      // cleanup
      try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }

      return { success: true, filename, uploadedAt: new Date(), s3: uploadResult };
    } catch (e: any) {
      this.logger.error(`Backup failed: ${e.message || e}`);
      const log = this.backupLogRepository.create({
        companyId: null as any,
        backupType: BackupType.AUTOMATIC,
        backupLocation: '',
        backupSize: 0,
        status: BackupStatus.FAILED,
      });
      await this.backupLogRepository.save(log);
      return { success: false, error: e.message || String(e) };
    }
  }

  getBackupStatus() {
    return {
      automated: true,
      frequency: 'daily',
      retention: '30 days',
      location: 'AWS S3 UAE Region',
    };
  }
}