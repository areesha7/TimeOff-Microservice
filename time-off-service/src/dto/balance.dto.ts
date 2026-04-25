// src/dto/balance.dto.ts
import { IsString, IsNumber, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class GetBalanceResponseDto {
  employeeId: string;
  locationId: string;
  balanceDays: number;
  lastSyncedAt: Date | null;
}

export class SyncRealtimeRequestDto {
  @IsString()
  employeeId: string;

  @IsString()
  locationId: string;
}

export class SyncRealtimeResponseDto {
  updated: boolean;
  balanceDays: number;
}

export class BatchSyncItemDto {
  @IsString()
  employeeId: string;

  @IsString()
  locationId: string;

  @IsNumber()
  balanceDays: number;
}

export class BatchSyncRequestDto {
  items: BatchSyncItemDto[];
}

export class BatchSyncResponseDto {
  synced: number;
  failed: number;
}