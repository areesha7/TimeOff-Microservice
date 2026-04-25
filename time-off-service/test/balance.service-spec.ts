// test/balance.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BalanceService } from '../src/services/balance.service';
import { HcmClientService } from '../src/services/hcm-client.service';
import { Balance } from '../src/entities/balance.entity';
import { TimeOffRequest } from '../src/entities/time-off-request.entity';

describe('BalanceService', () => {
  let service: BalanceService;
  let hcmClient: HcmClientService;

  const mockBalanceRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  const mockRequestRepository = {
    find: jest.fn(),
  };

  const mockDataSource = {
    createQueryRunner: jest.fn().mockReturnValue({
      connect: jest.fn(),
      startTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
      manager: {
        findOne: jest.fn(),
        save: jest.fn(),
        find: jest.fn(),
        create: jest.fn(),
      },
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BalanceService,
        {
          provide: getRepositoryToken(Balance),
          useValue: mockBalanceRepository,
        },
        {
          provide: getRepositoryToken(TimeOffRequest),
          useValue: mockRequestRepository,
        },
        {
          provide: HcmClientService,
          useValue: {
            getBalance: jest.fn(),
            deductBalance: jest.fn(),
            restoreBalance: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    service = module.get<BalanceService>(BalanceService);
    hcmClient = module.get<HcmClientService>(HcmClientService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getBalance', () => {
    it('should refresh from HCM and return cached balance', async () => {
      const mockBalance = {
        employeeId: 'emp1',
        locationId: 'loc1',
        balanceDays: 15,
        lastSyncedAt: new Date(),
      };

      jest.spyOn(service, 'refreshFromHcm').mockResolvedValue(15);
      mockBalanceRepository.findOne.mockResolvedValue(mockBalance);

      const result = await service.getBalance('emp1', 'loc1');
      
      expect(result.balanceDays).toBe(15);
      expect(service.refreshFromHcm).toHaveBeenCalledWith('emp1', 'loc1');
    });

    it('should return 0 balance if no record exists', async () => {
      jest.spyOn(service, 'refreshFromHcm').mockResolvedValue(0);
      mockBalanceRepository.findOne.mockResolvedValue(null);

      const result = await service.getBalance('emp1', 'loc1');
      
      expect(result.balanceDays).toBe(0);
      expect(result.lastSyncedAt).toBeNull();
    });
  });

  describe('checkBalanceWithLocalCache', () => {
    it('should throw if insufficient balance', async () => {
      mockBalanceRepository.findOne.mockResolvedValue({ balanceDays: 5 });

      await expect(service.checkBalanceWithLocalCache('emp1', 'loc1', 10))
        .rejects.toThrow('Insufficient leave balance based on local cache');
    });

    it('should not throw if sufficient balance', async () => {
      mockBalanceRepository.findOne.mockResolvedValue({ balanceDays: 15 });

      await expect(service.checkBalanceWithLocalCache('emp1', 'loc1', 10))
        .resolves.not.toThrow();
    });
  });

  describe('applyBatchSync', () => {
    it('should apply batch sync with pending requests consideration', async () => {
      const batchItems = [
        { employeeId: 'emp1', locationId: 'loc1', balanceDays: 20 },
      ];

      const mockPendingRequests = [
        { daysRequested: 3 },
        { daysRequested: 2 },
      ];

      const queryRunner = mockDataSource.createQueryRunner();
      queryRunner.manager.find.mockResolvedValue(mockPendingRequests);
      queryRunner.manager.findOne.mockResolvedValue(null);
      queryRunner.manager.create.mockReturnValue({});
      queryRunner.manager.save.mockResolvedValue({});

      const result = await service.applyBatchSync(batchItems);
      
      expect(result.synced).toBe(1);
      expect(result.failed).toBe(0);
    });
  });
});