import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { TimeOffRequest, RequestStatus } from '../entities/time-off-request.entity';
import { BalanceService } from './balance.service';
import { HcmClientService } from './hcm-client.service';
import { BusinessException } from '../exceptions/http-exceptions.filter';

@Injectable()
export class RequestService {
  private readonly logger = new Logger(RequestService.name);

  constructor(
    @InjectRepository(TimeOffRequest)
    private requestRepository: Repository<TimeOffRequest>,
    private balanceService: BalanceService,
    private hcmClient: HcmClientService,
    private dataSource: DataSource,
  ) {}

  async createRequest(
    employeeId: string,
    locationId: string,
    startDate: string,
    endDate: string,
    reason?: string,
  ): Promise<{ requestId: number; balanceAfter: number }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Validate dates
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        throw new BusinessException(400, 'INVALID_DATE', 'Invalid date format');
      }
      
      if (end < start) {
        throw new BusinessException(400, 'INVALID_DATE_RANGE', 'End date cannot be before start date');
      }
      
      const daysRequested = this.calculateDays(startDate, endDate);
      this.logger.log(`Creating request for ${employeeId}: ${daysRequested} days`);

      // Check local balance first (fast check)
      await this.balanceService.checkBalanceWithLocalCache(employeeId, locationId, daysRequested);
      
      // Refresh from HCM and check again
      const hcmBalance = await this.balanceService.refreshFromHcm(employeeId, locationId);
      if (hcmBalance < daysRequested) {
        throw new BusinessException(400, 'INSUFFICIENT_BALANCE', 'Insufficient balance according to HCM');
      }

      const request = this.requestRepository.create({
        employeeId,
        locationId,
        startDate,
        endDate,
        daysRequested,
        status: 'PENDING' as RequestStatus,
        reason: reason || null,
      });

      const savedRequest = await queryRunner.manager.save(request);
      this.logger.log(`Request created with ID: ${savedRequest.id}`);

      // Deduct from balance (provisional)
      await this.balanceService.deductBalance(employeeId, locationId, daysRequested, savedRequest.id, true);

      await queryRunner.commitTransaction();

      const finalBalance = await this.balanceService.getBalance(employeeId, locationId);

      return {
        requestId: savedRequest.id,
        balanceAfter: finalBalance.balanceDays,
      };
    } catch (error) {
      this.logger.error(`Create request failed: ${error.message}`);
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async approveRequest(requestId: number, reviewedBy: string): Promise<{ status: string }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const request = await queryRunner.manager.findOne(TimeOffRequest, {
        where: { id: requestId },
      });

      if (!request) {
        throw new BusinessException(404, 'REQUEST_NOT_FOUND', 'Request not found');
      }

      if (request.status !== 'PENDING') {
        throw new BusinessException(400, 'INVALID_STATUS_TRANSITION', `Cannot approve request with status ${request.status}`);
      }

      // DO NOT re-check balance here - the deduction already happened
      // Just confirm the approval
      request.status = 'APPROVED';
      request.reviewedBy = reviewedBy;
      await queryRunner.manager.save(request);

      await queryRunner.commitTransaction();
      this.logger.log(`Request ${requestId} approved`);

      return { status: 'APPROVED' };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async rejectRequest(requestId: number, reviewedBy: string, reason?: string): Promise<{ status: string }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const request = await queryRunner.manager.findOne(TimeOffRequest, {
        where: { id: requestId },
      });

      if (!request) {
        throw new BusinessException(404, 'REQUEST_NOT_FOUND', 'Request not found');
      }

      if (request.status !== 'PENDING') {
        throw new BusinessException(400, 'INVALID_STATUS_TRANSITION', `Cannot reject request with status ${request.status}`);
      }

      // Restore balance
      await this.balanceService.restoreBalance(request.employeeId, request.locationId, request.daysRequested, request.id);

      request.status = 'REJECTED';
      request.reviewedBy = reviewedBy;
      if (reason) {
        request.reason = reason;
      }
      await queryRunner.manager.save(request);

      await queryRunner.commitTransaction();
      this.logger.log(`Request ${requestId} rejected`);

      return { status: 'REJECTED' };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async cancelRequest(requestId: number): Promise<{ status: string }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const request = await queryRunner.manager.findOne(TimeOffRequest, {
        where: { id: requestId },
      });

      if (!request) {
        throw new BusinessException(404, 'REQUEST_NOT_FOUND', 'Request not found');
      }

      if (request.status !== 'PENDING') {
        throw new BusinessException(400, 'INVALID_STATUS_TRANSITION', `Cannot cancel request with status ${request.status}`);
      }

      await this.balanceService.restoreBalance(request.employeeId, request.locationId, request.daysRequested, request.id);

      request.status = 'CANCELLED';
      await queryRunner.manager.save(request);

      await queryRunner.commitTransaction();
      this.logger.log(`Request ${requestId} cancelled`);

      return { status: 'CANCELLED' };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getRequestsForEmployee(employeeId: string, status?: string, locationId?: string): Promise<TimeOffRequest[]> {
    const query = this.requestRepository.createQueryBuilder('request')
      .where('request.employeeId = :employeeId', { employeeId });

    if (status) {
      query.andWhere('request.status = :status', { status });
    }

    if (locationId) {
      query.andWhere('request.locationId = :locationId', { locationId });
    }

    return query.orderBy('request.createdAt', 'DESC').getMany();
  }

  async getRequestDetail(requestId: number): Promise<TimeOffRequest | null> {
    return this.requestRepository.findOne({
      where: { id: requestId },
    });
  }

  private calculateDays(startDate: string, endDate: string): number {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays;
    } catch (error) {
      this.logger.error(`Error calculating days: ${error.message}`);
      return 1;
    }
  }
}