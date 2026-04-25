// src/controllers/request.controller.ts
import { Controller, Post, Get, Patch, Body, Param, Query } from '@nestjs/common';
import { RequestService } from '../services/request.service';
import { CreateRequestDto, CreateRequestResponseDto, RequestDetailDto, ApproveRequestDto, RejectRequestDto, QueryRequestsDto } from '../dto/request.dto';
import { TimeOffRequest } from '../entities/time-off-request.entity';

@Controller('requests')
export class RequestController {
  constructor(private requestService: RequestService) {}

  @Post()
  async createRequest(@Body() createDto: CreateRequestDto): Promise<CreateRequestResponseDto> {
    const { requestId, balanceAfter } = await this.requestService.createRequest(
      createDto.employeeId,
      createDto.locationId,
      createDto.startDate,
      createDto.endDate,
      createDto.reason,
    );
    return {
      requestId,
      status: 'PENDING',
      balanceAfter,
    };
  }

  @Get(':employeeId')
  async getRequestsForEmployee(
    @Param('employeeId') employeeId: string,
    @Query() query: QueryRequestsDto,
  ): Promise<TimeOffRequest[]> {
    return this.requestService.getRequestsForEmployee(employeeId, query.status, query.locationId);
  }

  @Get(':requestId/detail')
  async getRequestDetail(@Param('requestId') requestId: number): Promise<RequestDetailDto | null> {
    const request = await this.requestService.getRequestDetail(requestId);
    if (!request) return null;
    
    return {
      requestId: request.id,
      employeeId: request.employeeId,
      locationId: request.locationId,
      startDate: request.startDate,
      endDate: request.endDate,
      daysRequested: request.daysRequested,
      status: request.status,
      reason: request.reason,
      reviewedBy: request.reviewedBy,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
    };
  }

  @Patch(':requestId/approve')
  async approveRequest(
    @Param('requestId') requestId: number,
    @Body() approveDto: ApproveRequestDto,
  ): Promise<{ requestId: number; status: string }> {
    const result = await this.requestService.approveRequest(requestId, approveDto.reviewedBy);
    return { requestId, status: result.status };
  }

  @Patch(':requestId/reject')
  async rejectRequest(
    @Param('requestId') requestId: number,
    @Body() rejectDto: RejectRequestDto,
  ): Promise<{ requestId: number; status: string }> {
    const result = await this.requestService.rejectRequest(requestId, rejectDto.reviewedBy, rejectDto.reason);
    return { requestId, status: result.status };
  }

  @Patch(':requestId/cancel')
  async cancelRequest(@Param('requestId') requestId: number): Promise<{ requestId: number; status: string }> {
    const result = await this.requestService.cancelRequest(requestId);
    return { requestId, status: result.status };
  }
}