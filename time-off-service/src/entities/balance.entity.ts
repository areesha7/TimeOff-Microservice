// src/entities/balance.entity.ts
import { Entity, Column, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('balances')
@Unique(['employeeId', 'locationId'])
export class Balance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  employeeId: string;

  @Column({ type: 'text' })
  locationId: string;

  @Column({ type: 'real', default: 0 })
  balanceDays: number;

  @Column({ type: 'datetime', nullable: true })
  lastSyncedAt: Date | null;
}