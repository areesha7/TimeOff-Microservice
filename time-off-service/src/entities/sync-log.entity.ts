// src/entities/sync-log.entity.ts
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';

export type SyncType = 'REALTIME' | 'BATCH';
export type SyncStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED';
export type TriggeredBy = 'SYSTEM' | 'WEBHOOK' | 'MANUAL';

@Entity('sync_logs')
export class SyncLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  syncType: SyncType;

  @Column({ type: 'text' })
  status: SyncStatus;

  @Column({ type: 'text', nullable: true })
  triggeredBy: TriggeredBy | null;

  @Column({ type: 'integer', nullable: true })
  recordsSynced: number | null;

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @CreateDateColumn()
  createdAt: Date;
}