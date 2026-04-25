// src/modules/hcm.module.ts
import { Module } from '@nestjs/common';
import { HcmClientService } from '../services/hcm-client.service';

@Module({
  providers: [HcmClientService],
  exports: [HcmClientService],
})
export class HcmModule {}