export type CommandType = 'IMPORT' | 'UPDATE' | 'IMPORT_BATCH' | 'SAVE_SCHEDULE' | 'METADATA_BATCH' | 'INVENTORY_BATCH_UPDATE' | 'STOCKCHECK_BATCH_UPDATE' | 'STOCKCHECK_BATCH_DELETE';

export interface QueueCommand {
  id: string;
  type: CommandType;
  payload: any;
  timestamp: number;
  status?: 'PENDING' | 'SYNCED' | 'FAILED';
  retryCount?: number;
}