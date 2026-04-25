// src/services/sync.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SyncLog, SyncType, SyncStatus, TriggeredBy } from '../entities/sync-log.entity';
import { BalanceService } from './balance.service';
import { HcmClientService } from './hcm-client.service';

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    @InjectRepository(SyncLog)
    private syncLogRepository: Repository<SyncLog>,
    private balanceService: BalanceService,
    private hcmClient: HcmClientService,
  ) {}

  async triggerRealtimeSync(employeeId: string, locationId: string): Promise<{ updated: boolean; balanceDays: number }> {
    const syncLog = this.syncLogRepository.create({
      syncType: 'REALTIME',
      status: 'SUCCESS',
      triggeredBy: 'SYSTEM',
    });

    try {
      const balance = await this.balanceService.refreshFromHcm(employeeId, locationId);
      syncLog.recordsSynced = 1;
      await this.syncLogRepository.save(syncLog);
      return { updated: true, balanceDays: balance };
    } catch (error) {
      syncLog.status = 'FAILED';
      syncLog.errorMessage = error.message;
      await this.syncLogRepository.save(syncLog);
      throw error;
    }
  }

  async triggerBatchSync(triggeredBy: TriggeredBy = 'SYSTEM'): Promise<{ synced: number; failed: number }> {
    const syncLog = this.syncLogRepository.create({
      syncType: 'BATCH',
      status: 'SUCCESS',
      triggeredBy,
    });

    try {
      const hcmBalances = await this.hcmClient.getBatchBalances();
      const result = await this.balanceService.applyBatchSync(hcmBalances);
      
      syncLog.recordsSynced = result.synced;
      if (result.failed > 0) {
        syncLog.status = 'PARTIAL';
        syncLog.errorMessage = `Failed to sync ${result.failed} records`;
      }
      
      await this.syncLogRepository.save(syncLog);
      return result;
    } catch (error) {
      syncLog.status = 'FAILED';
      syncLog.errorMessage = error.message;
      await this.syncLogRepository.save(syncLog);
      throw error;
    }
  }

  @Cron('*/15 * * * *') // Run every 15 minutes
  async scheduledBatchSync() {
    this.logger.log('Running scheduled batch sync with HCM');
    try {
      const result = await this.triggerBatchSync('SYSTEM');
      this.logger.log(`Batch sync completed: ${result.synced} synced, ${result.failed} failed`);
    } catch (error) {
      this.logger.error(`Scheduled batch sync failed: ${error.message}`);
    }
  }
}