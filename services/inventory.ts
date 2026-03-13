import { InventoryItem } from '../types';
import { HttpService } from './http';
import { WorkerService } from './worker';

export const InventoryService = {
  /**
   * Fetch Inventory Data from Server
   * Supports Delta Sync if lastUpdated timestamp is provided.
   */
  fetchInventory: async (lastUpdated: number = 0): Promise<{ items: InventoryItem[], serverTimestamp: number } | null> => {
    try {
      console.log(`[Service] Fetching inventory changes since: ${new Date(lastUpdated).toLocaleString()}`);

      const params = new URLSearchParams();
      params.append('action', 'getInventory');
      params.append('lastUpdated', lastUpdated.toString());
      
      const response = await HttpService.get(params);
      const data = await response.json();

      if (data.error) throw new Error(data.error);

      // Nếu không có dữ liệu mới (data.data rỗng hoặc null)
      if (!data.data || data.data.length === 0) {
        return null; 
      }

      console.log(`[Service] Received ${data.data.length} updated rows. Processing via Worker...`);

      // Transform dữ liệu thô sang Object (sử dụng Worker)
      const newItems = await WorkerService.transformData(data.data);

      return {
          items: newItems,
          serverTimestamp: data.serverTimestamp || Date.now()
      };

    } catch (error) {
      console.error("Inventory Fetch Error:", error);
      throw error; 
    }
  },

  /**
   * Fetch Meta Data (Danh mục) from Server
   */
  fetchMetaData: async () => {
    try {
      const params = new URLSearchParams();
      params.append('action', 'getMetaData');
      const response = await HttpService.get(params);
      const data = await response.json();

      if (data.success) {
        return data.data;
      } else {
        throw new Error(data.message || 'Failed to fetch metadata');
      }
    } catch (error) {
      console.error("MetaData Fetch Error:", error);
      throw error;
    }
  },

  /**
   * Update Meta Data (Add/Delete/Update)
   */
  updateMetaData: async (category: string, operation: 'ADD' | 'DELETE' | 'UPDATE', value: string, code?: string, extra?: string, oldValue?: string) => {
    try {
      const response = await HttpService.post({
        action: 'updateMetaData',
        category,
        operation,
        value,
        code,
        extra,
        oldValue // Needed for UPDATE to find the original row
      });
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Action failed');
      }
      return data;
    } catch (error) {
       console.error("MetaData Update Error:", error);
       throw error;
    }
  },

  batchMetaData: async (operations: any[]) => {
    try {
      const response = await HttpService.post({
        action: 'batch',
        commands: [{
            id: `META-${Date.now()}`,
            type: 'METADATA_BATCH',
            payload: operations
        }]
      });
      const data = await response.json();
      if (!data.success) {
          throw new Error(data.message || 'Batch failed');
      }
      // Check individual results
      if (data.results && data.results.some((r: any) => !r.success)) {
          const failed = data.results.find((r: any) => !r.success);
          throw new Error(failed.message || 'Batch operation failed');
      }
      return data;
    } catch (error) {
        console.error("MetaData Batch Error:", error);
        throw error;
    }
  },

  /**
   * Batch Update Inventory (For Reconciliation)
   */
  updateInventoryBatch: async (items: InventoryItem[]) => {
    try {
      // Assuming backend supports 'batch' with 'INVENTORY_UPDATE'
      // Or we can use a specific action 'updateInventoryBatch' if available
      // For now, let's use a generic structure that likely matches the backend
      const response = await HttpService.post({
        action: 'batch',
        commands: [{
            id: `INV-${Date.now()}`,
            type: 'INVENTORY_BATCH_UPDATE', // Hypothetical type
            payload: items
        }]
      });
      
      const data = await response.json();
      if (!data.success) {
          throw new Error(data.message || 'Batch update failed');
      }
      return data;
    } catch (error) {
        console.error("Inventory Batch Update Error:", error);
        throw error;
    }
  }
};