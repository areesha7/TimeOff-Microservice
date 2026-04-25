// src/services/hcm-client.service.ts
import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { BusinessException } from '../exceptions/http-exceptions.filter';

export interface HcmBalanceResponse {
  employeeId: string;
  locationId: string;
  balanceDays: number;
}

export interface HcmDeductRequest {
  employeeId: string;
  locationId: string;
  days: number;
  requestId: number;
}

export interface HcmRestoreRequest {
  employeeId: string;
  locationId: string;
  days: number;
  requestId: number;
}

@Injectable()
export class HcmClientService {
  private readonly logger = new Logger(HcmClientService.name);
  private readonly hcmClient: AxiosInstance;
  private isMockMode = true; // Use mock HCM for testing

  constructor() {
    this.hcmClient = axios.create({
      baseURL: process.env.HCM_API_URL || 'http://localhost:3001',
      timeout: 5000,
    });
  }

  async getBalance(employeeId: string, locationId: string): Promise<number> {
    try {
      if (this.isMockMode) {
        // Mock HCM response for testing
        return this.mockGetBalance(employeeId, locationId);
      }

      const response = await this.hcmClient.get(`/hcm/balance/${employeeId}/${locationId}`);
      return response.data.balanceDays;
    } catch (error) {
      this.logger.error(`Failed to get balance from HCM: ${error.message}`);
      throw new BusinessException(503, 'HCM_UNAVAILABLE', 'HCM service is temporarily unavailable');
    }
  }

  async deductBalance(employeeId: string, locationId: string, days: number, requestId: number): Promise<void> {
    try {
      if (this.isMockMode) {
        // Mock HCM deduction
        return this.mockDeductBalance(employeeId, locationId, days);
      }

      await this.hcmClient.post('/hcm/deduct', {
        employeeId,
        locationId,
        days,
        requestId,
      });
    } catch (error) {
      if (error.response?.status === 400) {
        throw new BusinessException(400, 'HCM_VALIDATION_FAILED', 'HCM rejected the deduction request');
      }
      if (error.response?.status === 404) {
        throw new BusinessException(400, 'INVALID_DIMENSIONS', 'Invalid employee/location combination');
      }
      throw new BusinessException(503, 'HCM_UNAVAILABLE', 'Failed to deduct balance from HCM');
    }
  }

  async restoreBalance(employeeId: string, locationId: string, days: number, requestId: number): Promise<void> {
    try {
      if (this.isMockMode) {
        // Mock HCM restore
        return this.mockRestoreBalance(employeeId, locationId, days);
      }

      await this.hcmClient.post('/hcm/restore', {
        employeeId,
        locationId,
        days,
        requestId,
      });
    } catch (error) {
      this.logger.error(`Failed to restore balance in HCM: ${error.message}`);
      // Don't throw - log and continue
    }
  }

  async getBatchBalances(): Promise<HcmBalanceResponse[]> {
    try {
      if (this.isMockMode) {
        return this.mockGetBatchBalances();
      }

      const response = await this.hcmClient.get('/hcm/batch');
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to get batch balances from HCM: ${error.message}`);
      throw new BusinessException(503, 'HCM_UNAVAILABLE', 'Failed to fetch batch balances from HCM');
    }
  }

  // Mock implementations for testing
  private mockBalances: Map<string, number> = new Map();

  private getKey(employeeId: string, locationId: string): string {
    return `${employeeId}:${locationId}`;
  }

  private mockGetBalance(employeeId: string, locationId: string): number {
    const key = this.getKey(employeeId, locationId);
    return this.mockBalances.get(key) || 10; // Default 10 days
  }

  private async mockDeductBalance(employeeId: string, locationId: string, days: number): Promise<void> {
    const key = this.getKey(employeeId, locationId);
    const current = this.mockBalances.get(key) || 10;
    if (current < days) {
      throw new Error('Insufficient balance');
    }
    this.mockBalances.set(key, current - days);
  }

  private async mockRestoreBalance(employeeId: string, locationId: string, days: number): Promise<void> {
    const key = this.getKey(employeeId, locationId);
    const current = this.mockBalances.get(key) || 10;
    this.mockBalances.set(key, current + days);
  }

  private mockGetBatchBalances(): HcmBalanceResponse[] {
    const result: HcmBalanceResponse[] = [];
    for (const [key, balanceDays] of this.mockBalances.entries()) {
      const [employeeId, locationId] = key.split(':');
      result.push({ employeeId, locationId, balanceDays });
    }
    return result;
  }

  // For testing - allow setting mock balances
  setMockBalance(employeeId: string, locationId: string, balanceDays: number): void {
    const key = this.getKey(employeeId, locationId);
    this.mockBalances.set(key, balanceDays);
  }
}