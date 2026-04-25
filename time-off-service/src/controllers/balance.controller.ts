// src/controllers/balance.controller.ts
import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { BalanceService } from '../services/balance.service';
import { SyncService } from '../services/sync.service';
import { GetBalanceResponseDto, SyncRealtimeRequestDto, SyncRealtimeResponseDto, BatchSyncRequestDto, BatchSyncResponseDto } from '../dto/balance.dto';

@Controller('balances')
export class BalanceController {
  constructor(
    private balanceService: BalanceService,
    private syncService: SyncService,
  ) {}

  @Get(':employeeId/:locationId')
  async getBalance(
    @Param('employeeId') employeeId: string,
    @Param('locationId') locationId: string,
  ): Promise<GetBalanceResponseDto> {
    const { balanceDays, lastSyncedAt } = await this.balanceService.getBalance(employeeId, locationId);
    return {
      employeeId,
      locationId,
      balanceDays,
      lastSyncedAt,
    };
  }

  @Post('sync/realtime')
  async syncRealtime(@Body() syncDto: SyncRealtimeRequestDto): Promise<SyncRealtimeResponseDto> {
    return this.syncService.triggerRealtimeSync(syncDto.employeeId, syncDto.locationId);
  }

  @Post('sync/batch')
  async syncBatch(@Body() batchDto: BatchSyncRequestDto): Promise<BatchSyncResponseDto> {
    return this.balanceService.applyBatchSync(batchDto.items);
  }
}