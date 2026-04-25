// src/modules/request.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TimeOffRequest } from '../entities/time-off-request.entity';
import { RequestController } from '../controllers/request.controller';
import { RequestService } from '../services/request.service';
import { BalanceService } from '../services/balance.service';
import { HcmClientService } from '../services/hcm-client.service';
import { Balance } from '../entities/balance.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TimeOffRequest, Balance])],
  controllers: [RequestController],
  providers: [RequestService, BalanceService, HcmClientService],
  exports: [RequestService],
})
export class RequestModule {}