// src/app.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { Balance } from './entities/balance.entity';
import { TimeOffRequest } from './entities/time-off-request.entity';
import { SyncLog } from './entities/sync-log.entity';
import { BalanceModule } from './modules/balance.module';
import { RequestModule } from './modules/request.module';
import { SyncModule } from './modules/sync.module';
import { HcmModule } from './modules/hcm.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'timeoff.db',
      entities: [Balance, TimeOffRequest, SyncLog],
      synchronize: true,
      logging: false,
    }),
    ScheduleModule.forRoot(),
    BalanceModule,
    RequestModule,
    SyncModule,
    HcmModule,
  ],
})
export class AppModule {}