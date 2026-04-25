import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Balance } from '../entities/balance.entity';
import { TimeOffRequest } from '../entities/time-off-request.entity';
import { HcmClientService } from './hcm-client.service';
import { BusinessException } from '../exceptions/http-exceptions.filter';

@Injectable()
export class BalanceService {
  private readonly logger = new Logger(BalanceService.name);

  constructor(
    @InjectRepository(Balance)
    private balanceRepository: Repository<Balance>,
    @InjectRepository(TimeOffRequest)
    private requestRepository: Repository<TimeOffRequest>,
    private hcmClient: HcmClientService,
    private dataSource: DataSource,
  ) {}

  async getBalance(employeeId: string, locationId: string): Promise<{ balanceDays: number; lastSyncedAt: Date | null }> {
    // Return cached value without refreshing from HCM
    let balance = await this.balanceRepository.findOne({
      where: { employeeId, locationId },
    });

    if (!balance) {
      balance = this.balanceRepository.create({
        employeeId,
        locationId,
        balanceDays: 10,
        lastSyncedAt: new Date(),
      });
      await this.balanceRepository.save(balance);
    }

    return {
      balanceDays: balance.balanceDays,
      lastSyncedAt: balance.lastSyncedAt,
    };
  }

  async refreshFromHcm(employeeId: string, locationId: string): Promise<number> {
    try {
      const hcmBalance = await this.hcmClient.getBalance(employeeId, locationId);
      this.logger.log(`Refreshed balance from HCM: ${hcmBalance} days`);
      
      let balance = await this.balanceRepository.findOne({
        where: { employeeId, locationId },
      });

      if (!balance) {
        balance = this.balanceRepository.create({
          employeeId,
          locationId,
          balanceDays: hcmBalance,
          lastSyncedAt: new Date(),
        });
      } else {
        balance.balanceDays = hcmBalance;
        balance.lastSyncedAt = new Date();
      }

      await this.balanceRepository.save(balance);
      return hcmBalance;
    } catch (error) {
      this.logger.error(`Failed to refresh balance from HCM: ${error.message}`);
      const cached = await this.balanceRepository.findOne({
        where: { employeeId, locationId },
      });
      return cached ? cached.balanceDays : 10;
    }
  }

  async deductBalance(
    employeeId: string,
    locationId: string,
    days: number,
    requestId: number,
    isProvisional: boolean = true,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let balance = await queryRunner.manager.findOne(Balance, {
        where: { employeeId, locationId },
      });

      if (!balance) {
        balance = queryRunner.manager.create(Balance, {
          employeeId,
          locationId,
          balanceDays: 10,
          lastSyncedAt: new Date(),
        });
        await queryRunner.manager.save(balance);
      }

      if (balance.balanceDays < days) {
        throw new BusinessException(400, 'INSUFFICIENT_BALANCE', 'Insufficient leave balance');
      }

      balance.balanceDays -= days;
      balance.lastSyncedAt = new Date();
      await queryRunner.manager.save(balance);

      // Always deduct from HCM for provisional too
      await this.hcmClient.deductBalance(employeeId, locationId, days, requestId);

      await queryRunner.commitTransaction();
      this.logger.log(`Deducted ${days} days from ${employeeId}, new balance: ${balance.balanceDays}`);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async restoreBalance(employeeId: string, locationId: string, days: number, requestId: number): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let balance = await queryRunner.manager.findOne(Balance, {
        where: { employeeId, locationId },
      });

      if (!balance) {
        balance = queryRunner.manager.create(Balance, {
          employeeId,
          locationId,
          balanceDays: 10,
          lastSyncedAt: new Date(),
        });
        await queryRunner.manager.save(balance);
      }

      balance.balanceDays += days;
      balance.lastSyncedAt = new Date();
      await queryRunner.manager.save(balance);

      await this.hcmClient.restoreBalance(employeeId, locationId, days, requestId);

      await queryRunner.commitTransaction();
      this.logger.log(`Restored ${days} days to ${employeeId}, new balance: ${balance.balanceDays}`);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Failed to restore balance: ${error.message}`);
    } finally {
      await queryRunner.release();
    }
  }

  async applyBatchSync(balances: Array<{ employeeId: string; locationId: string; balanceDays: number }>): Promise<{ synced: number; failed: number }> {
    let synced = 0;
    let failed = 0;

    for (const item of balances) {
      try {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
          const pendingRequests = await queryRunner.manager.find(TimeOffRequest, {
            where: {
              employeeId: item.employeeId,
              locationId: item.locationId,
              status: 'PENDING',
            },
          });

          const totalPendingDays = pendingRequests.reduce((sum, req) => sum + req.daysRequested, 0);
          const effectiveBalance = item.balanceDays - totalPendingDays;

          let balance = await queryRunner.manager.findOne(Balance, {
            where: {
              employeeId: item.employeeId,
              locationId: item.locationId,
            },
          });

          if (!balance) {
            balance = queryRunner.manager.create(Balance, {
              employeeId: item.employeeId,
              locationId: item.locationId,
              balanceDays: effectiveBalance,
              lastSyncedAt: new Date(),
            });
          } else {
            balance.balanceDays = effectiveBalance;
            balance.lastSyncedAt = new Date();
          }

          await queryRunner.manager.save(balance);
          await queryRunner.commitTransaction();
          synced++;
        } catch (error) {
          await queryRunner.rollbackTransaction();
          this.logger.error(`Failed to sync balance for ${item.employeeId}/${item.locationId}: ${error.message}`);
          failed++;
        } finally {
          await queryRunner.release();
        }
      } catch (error) {
        failed++;
        this.logger.error(`Failed to process batch sync item: ${error.message}`);
      }
    }

    return { synced, failed };
  }

  async checkBalanceWithLocalCache(employeeId: string, locationId: string, daysRequested: number): Promise<void> {
    let balance = await this.balanceRepository.findOne({
      where: { employeeId, locationId },
    });

    if (!balance) {
      balance = this.balanceRepository.create({
        employeeId,
        locationId,
        balanceDays: 10,
        lastSyncedAt: new Date(),
      });
      await this.balanceRepository.save(balance);
      this.logger.log(`Created default balance for ${employeeId}: 10 days`);
    }

    if (balance.balanceDays < daysRequested) {
      this.logger.warn(`Insufficient balance: ${balance.balanceDays} < ${daysRequested}`);
      throw new BusinessException(400, 'INSUFFICIENT_BALANCE', 'Insufficient leave balance based on local cache');
    }
    
    this.logger.log(`Balance check passed: ${balance.balanceDays} >= ${daysRequested}`);
  }
}