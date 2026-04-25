// src/dto/request.dto.ts
import { IsString, IsDateString, IsOptional, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateRequestDto {
  @IsString()
  employeeId: string;

  @IsString()
  locationId: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class CreateRequestResponseDto {
  requestId: number;
  status: string;
  balanceAfter: number;
}

export class RequestDetailDto {
  requestId: number;
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  daysRequested: number;
  status: string;
  reason: string | null;
  reviewedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class ApproveRequestDto {
  @IsString()
  reviewedBy: string;
}

export class RejectRequestDto {
  @IsString()
  reviewedBy: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class QueryRequestsDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  locationId?: string;
}