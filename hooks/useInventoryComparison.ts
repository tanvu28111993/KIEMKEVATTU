import { useMemo } from 'react';
import { InventoryItem } from '../types';

export interface ComparisonResult extends InventoryItem {
  comparisonStatus?: 'MATCH' | 'MISMATCH' | 'NEW' | 'MISSING';
  diffFields?: string[];
}

export const useInventoryComparison = (systemInventory: InventoryItem[], stockCheckData: InventoryItem[]) => {
  const comparisonData = useMemo(() => {
    const systemMap = new Map<string, InventoryItem>();
    systemInventory.forEach(item => {
      systemMap.set(item.sku, item);
    });

    const stockCheckMap = new Map<string, InventoryItem>();
    stockCheckData.forEach(item => {
      stockCheckMap.set(item.sku, item);
    });

    const result: ComparisonResult[] = [];

    // Check items in stockCheckData
    stockCheckData.forEach(stockItem => {
      const systemItem = systemMap.get(stockItem.sku);
      if (!systemItem) {
        result.push({
          ...stockItem,
          comparisonStatus: 'NEW',
          diffFields: [],
        });
      } else {
        const diffFields: string[] = [];
        let isMismatch = false;

        // Compare relevant fields
        const fieldsToCompare: (keyof InventoryItem)[] = [
          'purpose', 'packetCode', 'paperType', 'gsm', 'supplier', 'manufacturer',
          'length', 'width', 'weight', 'quantity', 'location'
        ];

        fieldsToCompare.forEach(field => {
          if (String(systemItem[field] || '') !== String(stockItem[field] || '')) {
            isMismatch = true;
            diffFields.push(field);
          }
        });

        if (isMismatch) {
          result.push({
            ...stockItem,
            comparisonStatus: 'MISMATCH',
            diffFields,
          });
        } else {
          result.push({
            ...stockItem,
            comparisonStatus: 'MATCH',
            diffFields: [],
          });
        }
      }
    });

    // Check items only in systemInventory (MISSING)
    systemInventory.forEach(systemItem => {
      if (!stockCheckMap.has(systemItem.sku)) {
        result.push({
          ...systemItem,
          comparisonStatus: 'MISSING',
          diffFields: [],
        });
      }
    });

    return result;
  }, [systemInventory, stockCheckData]);

  return { comparisonData };
};
