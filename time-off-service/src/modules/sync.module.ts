// src/modules/sync.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SyncLog } from '../entities/sync-log.entity';
import { Balance } from '../entities/balance.entity';
import { TimeOffRequest } from '../entities/time-off-request.entity';
import { SyncService } from '../services/sync.service';
import { BalanceService } from '../services/balance.service';
import { HcmClientService } from '../services/hcm-client.service';

@Module({
  imports: [TypeOrmModule.forFeature([SyncLog, Balance, TimeOffRequest])],
  providers: [SyncService, BalanceService, HcmClientService],
  exports: [SyncService],
})
export class SyncModule {}