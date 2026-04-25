// src/modules/balance.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Balance } from '../entities/balance.entity';
import { TimeOffRequest } from '../entities/time-off-request.entity';
import { BalanceController } from '../controllers/balance.controller';
import { BalanceService } from '../services/balance.service';
import { HcmClientService } from '../services/hcm-client.service';
import { SyncService } from '../services/sync.service';
import { SyncLog } from '../entities/sync-log.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Balance, TimeOffRequest, SyncLog])],
  controllers: [BalanceController],
  providers: [BalanceService, HcmClientService, SyncService],
  exports: [BalanceService],
})
export class BalanceModule {}