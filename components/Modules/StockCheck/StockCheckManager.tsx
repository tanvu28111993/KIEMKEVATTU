import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useStockCheckQuery } from '../../../hooks/useStockCheckQuery'; 
import { useInventoryQuery } from '../../../hooks/useInventoryQuery'; // Need system inventory for comparison
import { useUIStore } from '../../../stores/uiStore'; 
import { InventoryToolbar } from '../Inventory/InventoryToolbar'; 
import { InventoryTable } from '../Inventory/InventoryTable'; 
import { useInventoryFilter } from '../../../hooks/useInventoryFilter';
import { useTableSelection } from '../../../hooks/useTableSelection';
import { INVENTORY_COLUMNS, getDefaultCellStyle } from '../../../utils/inventoryColumnConfig';
import { useToast } from '../../../contexts/ToastContext';
import { GLOBAL_EVENTS, QUERY_KEYS } from '../../../utils/constants';
import { InventoryItem } from '../../../types';
import { useInventoryComparison, ComparisonResult } from '../../../hooks/useInventoryComparison';
import { useCommandQueue } from '../../../hooks/useCommandQueue';
import { useAuth } from '../../../contexts/AuthContext';
import { StockCheckEditModal } from './StockCheckEditModal';
import { StockCheckBulkEditModal } from './StockCheckBulkEditModal';
import { Edit3, Trash2 } from 'lucide-react';

export const StockCheckManager: React.FC = () => {
  // 1. Data & Fetching State
  const { stockCheckData, isLoading: isStockLoading, isFetching: isStockSyncing, refresh: refreshStock } = useStockCheckQuery();
  const { inventory: systemInventory, isLoading: isSystemLoading, refresh: refreshSystem } = useInventoryQuery();
  
  const isLoading = isStockLoading || isSystemLoading;
  const isSyncing = isStockSyncing;

  const { addToast } = useToast();
  const { addCommand, syncNow } = useCommandQueue();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  // 2. UI Global State
  const { stockCheckViewState, setStockCheckViewState } = useUIStore();
  
  // Modal State
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  
  // 3. Reconciliation Logic
  const { comparisonData } = useInventoryComparison(systemInventory || [], stockCheckData || []);

  // Determine which dataset to display based on mode
  const sourceData = useMemo(() => {
    // ALWAYS filter out MISSING items (items only in TONKHO)
    return comparisonData.filter(item => item.comparisonStatus !== 'MISSING');
  }, [comparisonData]);

  // 4. Business Logic Layer (Filtering)
  const {
    displayInventory,
    totalWeight,
    isFiltering,
    filters,
    sortConfig,
    updateFilter,
    handleSort,
    exportAndDownloadCSV
  } = useInventoryFilter(sourceData, stockCheckViewState);

  // 5. Selection Logic
  const { 
    selectedIds: selectedSkus, 
    handleSelectId: handleSelectRow, 
    handleSelectAll, 
    clearSelection 
  } = useTableSelection(displayInventory, (item: InventoryItem) => item.sku);

  // Sync state changes back to Global Store
  useEffect(() => {
    setStockCheckViewState(filters);
  }, [filters, setStockCheckViewState]);

  // Reset selection when filters change or refresh
  useEffect(() => {
    clearSelection();
  }, [filters, sortConfig, sourceData, clearSelection]);

  // Wrappers
  const handleRefresh = useCallback(() => {
      refreshStock();
      if (stockCheckViewState.reconciliationMode) {
          refreshSystem();
      }
  }, [refreshStock, refreshSystem, stockCheckViewState.reconciliationMode]);

  const handleExportCSV = useCallback(() => {
    exportAndDownloadCSV(INVENTORY_COLUMNS, "KiemKe");
  }, [exportAndDownloadCSV]);

  const handleUpdateInventory = useCallback(() => {
    if (selectedSkus.size === 0) return;

    // Get the items to update from stockCheckData
    const itemsToUpdate = stockCheckData.filter(item => selectedSkus.has(item.sku));

    if (itemsToUpdate.length === 0) return;

    // Add to command queue
    addCommand({
      id: `INV_BATCH_${Date.now()}`,
      type: 'INVENTORY_BATCH_UPDATE',
      payload: itemsToUpdate,
      timestamp: Date.now()
    }).then(() => syncNow());

    // Optimistic update for Inventory table
    queryClient.setQueryData(QUERY_KEYS.INVENTORY, (oldData: InventoryItem[] | undefined) => {
      if (!oldData) return oldData;
      
      const updateMap = new Map(itemsToUpdate.map(item => [item.sku, item]));
      
      // Update existing items
      const newData = oldData.map(item => {
        if (updateMap.has(item.sku)) {
          const updatedItem = updateMap.get(item.sku)!;
          updateMap.delete(item.sku); // Remove so we know what's left are new items
          return { ...item, ...updatedItem };
        }
        return item;
      });
      
      // Append new items
      const newItems = Array.from(updateMap.values());
      return [...newData, ...newItems];
    });

    addToast(`Đã đưa ${itemsToUpdate.length} mã vật tư vào hàng đợi cập nhật`, "success");
    clearSelection();
  }, [selectedSkus, stockCheckData, addCommand, syncNow, addToast, clearSelection, queryClient]);

  const handleRowDoubleClick = useCallback((item: InventoryItem) => {
    setEditingItem(item);
  }, []);

  const handleSaveEdit = useCallback((updatedItem: InventoryItem) => {
    // Update lastUpdated timestamp and importer
    const now = new Date();
    const formattedNow = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const itemToSave = { 
      ...updatedItem, 
      lastUpdated: formattedNow,
      importer: user?.username || updatedItem.importer
    };

    // Add to command queue to update KIEMKE sheet
    addCommand({
      id: `STOCKCHECK_EDIT_${Date.now()}`,
      type: 'STOCKCHECK_BATCH_UPDATE',
      payload: [itemToSave],
      timestamp: Date.now()
    }).then(() => syncNow());

    // Optimistic update for Stock Check table
    queryClient.setQueryData(QUERY_KEYS.STOCK_CHECK, (oldData: InventoryItem[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.map(item => item.sku === itemToSave.sku ? itemToSave : item);
    });
    
    addToast(`Đã lưu thay đổi cho SKU: ${itemToSave.sku}`, "success");
  }, [queryClient, addToast, addCommand, syncNow, user]);

  const handleSaveBulkEdit = useCallback((updates: Partial<InventoryItem>) => {
    if (selectedSkus.size === 0) return;

    // Filter out empty fields
    const validUpdates = Object.entries(updates).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== '') {
        acc[key as keyof InventoryItem] = value as never;
      }
      return acc;
    }, {} as Partial<InventoryItem>);

    if (Object.keys(validUpdates).length === 0) {
      addToast("Không có thông tin nào được cập nhật.", "info");
      return;
    }

    // Prepare items for backend update
    const itemsToUpdate: InventoryItem[] = [];
    const now = new Date();
    const formattedNow = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

    // Optimistic update for Stock Check table
    queryClient.setQueryData(QUERY_KEYS.STOCK_CHECK, (oldData: InventoryItem[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.map(item => {
        if (selectedSkus.has(item.sku)) {
          const updatedItem = { 
            ...item, 
            ...validUpdates, 
            lastUpdated: formattedNow,
            importer: user?.username || item.importer
          };
          itemsToUpdate.push(updatedItem);
          return updatedItem;
        }
        return item;
      });
    });

    if (itemsToUpdate.length > 0) {
      // Add to command queue to update KIEMKE sheet
      addCommand({
        id: `STOCKCHECK_BULK_EDIT_${Date.now()}`,
        type: 'STOCKCHECK_BATCH_UPDATE',
        payload: itemsToUpdate,
        timestamp: Date.now()
      }).then(() => syncNow());
    }
    
    addToast(`Đã áp dụng thay đổi cho ${selectedSkus.size} dòng đã chọn`, "success");
    setIsBulkEditing(false);
  }, [selectedSkus, queryClient, addToast, addCommand, syncNow, user]);

  const handleDeleteAll = useCallback(() => {
    const uniqueSkusCount = new Set(displayInventory.map(item => item.sku)).size;
    if (selectedSkus.size === 0 || selectedSkus.size !== uniqueSkusCount) return;

    if (!window.confirm(`Bạn có chắc chắn muốn xóa toàn bộ ${selectedSkus.size} dòng kiểm kê này? Hành động này không thể hoàn tác.`)) {
      return;
    }

    const skusToDelete = Array.from(selectedSkus);

    // Add to command queue to delete from KIEMKE sheet
    addCommand({
      id: `STOCKCHECK_BATCH_DELETE_${Date.now()}`,
      type: 'STOCKCHECK_BATCH_DELETE',
      payload: skusToDelete,
      timestamp: Date.now()
    }).then(() => syncNow());

    // Optimistic update for Stock Check table
    queryClient.setQueryData(QUERY_KEYS.STOCK_CHECK, (oldData: InventoryItem[] | undefined) => {
      if (!oldData) return oldData;
      return oldData.filter(item => !selectedSkus.has(item.sku));
    });

    addToast(`Đã xóa ${skusToDelete.length} dòng kiểm kê`, "success");
    clearSelection();
  }, [selectedSkus, displayInventory, queryClient, addToast, addCommand, syncNow, clearSelection]);

  // --- LISTEN FOR GLOBAL SHORTCUTS ---
  useEffect(() => {
    const handleGlobalSync = () => {
       addToast("Đang đồng bộ dữ liệu kiểm kê...", "info");
       handleRefresh();
    };

    window.addEventListener(GLOBAL_EVENTS.TRIGGER_SYNC, handleGlobalSync);

    return () => {
        window.removeEventListener(GLOBAL_EVENTS.TRIGGER_SYNC, handleGlobalSync);
    };
  }, [handleRefresh, addToast]);

  // Custom Cell Style for Reconciliation (Fallback)
  const getReconciliationStyle = useCallback((item: InventoryItem, isPending: boolean) => {
      return getDefaultCellStyle(item, isPending);
  }, []);

  // NEW: Custom Cell Override Style for highlighting specific diff cells
  const getReconciliationCellStyle = useCallback((item: InventoryItem, columnKey: string) => {
      const compItem = item as ComparisonResult;

      if (stockCheckViewState.reconciliationMode && compItem.comparisonStatus) {
          if (compItem.comparisonStatus === 'NEW') {
              return 'bg-brand-green text-white font-bold';
          }
          if (compItem.comparisonStatus === 'MATCH') {
              return 'text-gray-400 opacity-60 font-bold';
          }
      }

      if (compItem.comparisonStatus === 'MISMATCH') {
          // Highlight SKU text color for mismatched rows (always)
          if (columnKey === 'sku') {
              return 'text-brand-orange font-bold';
          }

          // Highlight specific diff cells only in reconciliation mode
          if (stockCheckViewState.reconciliationMode && compItem.diffFields && compItem.diffFields.includes(columnKey)) {
              return 'bg-brand-orange text-white font-bold border border-brand-orange';
          }
      }
      
      return undefined;
  }, [stockCheckViewState.reconciliationMode]);

  // NEW: Custom Cell Tooltip for showing original values
  const getReconciliationCellTooltip = useCallback((item: InventoryItem, columnKey: string) => {
      const compItem = item as ComparisonResult;

      if (stockCheckViewState.reconciliationMode && compItem.comparisonStatus === 'MISMATCH' && compItem.diffFields && compItem.diffFields.includes(columnKey)) {
          // Find the original item in systemInventory
          const originalItem = systemInventory?.find(i => i.sku === item.sku);
          if (originalItem) {
              let originalValue = originalItem[columnKey as keyof InventoryItem];
              
              // Format numeric values
              if (originalValue !== null && originalValue !== undefined && originalValue !== '') {
                  const colConfig = INVENTORY_COLUMNS.find(c => c.accessor === columnKey);
                  if (colConfig?.isNumeric) {
                      const num = Number(originalValue);
                      if (!isNaN(num)) {
                          originalValue = new Intl.NumberFormat('vi-VN').format(num);
                      }
                  }
              }

              return `Tồn kho: ${originalValue !== null && originalValue !== undefined && originalValue !== '' ? originalValue : 'Trống'}`;
          }
      }
      
      return undefined;
  }, [stockCheckViewState.reconciliationMode, systemInventory]);

  return (
    <div className="w-full h-full flex flex-col">
      <div className="mb-4">
          <InventoryToolbar 
            totalWeight={totalWeight}
            totalRows={displayInventory.length}
            isPending={isFiltering}
            isSyncing={isSyncing}
            
            filterState={filters}
            onUpdateFilter={updateFilter}
            
            onRefresh={handleRefresh}
            onExportCSV={handleExportCSV}
            onUpdateInventory={handleUpdateInventory}
            
            columns={INVENTORY_COLUMNS}
            selectedCount={selectedSkus.size}

            showReconciliationToggle={true}
            
            extraActions={
              <div className="flex items-center gap-2">
                {selectedSkus.size > 0 && selectedSkus.size === new Set(displayInventory.map(item => item.sku)).size && (
                  <button 
                    onClick={handleDeleteAll}
                    className="h-10 px-3 flex items-center gap-2 rounded-lg border transition-all text-sm font-medium whitespace-nowrap shadow-lg bg-red-600 border-red-500 text-white shadow-red-900/20 hover:bg-red-500 active:scale-95"
                    title="Xóa hết các dòng đang hiển thị"
                  >
                      <Trash2 className="w-4 h-4" /><span className="hidden md:inline">Xóa hết</span>
                  </button>
                )}
                <button 
                  disabled={selectedSkus.size === 0}
                  onClick={() => setIsBulkEditing(true)}
                  className={`h-10 px-3 flex items-center gap-2 rounded-lg border transition-all text-sm font-medium whitespace-nowrap shadow-lg ${
                    selectedSkus.size > 0 
                      ? 'bg-blue-600 border-blue-500 text-white shadow-blue-900/20 hover:bg-blue-500 active:scale-95' 
                      : 'bg-slate-800 border-slate-600 text-gray-500 opacity-50 cursor-not-allowed'
                  }`}
                  title="Sửa các dòng đã chọn"
                >
                    <Edit3 className="w-4 h-4" /><span className="hidden md:inline">Sửa</span>
                </button>
              </div>
            }
          />
      </div>

      <InventoryTable 
        data={displayInventory}
        isLoading={isLoading}
        isSyncing={isSyncing}
        columns={INVENTORY_COLUMNS}
        
        sortConfig={sortConfig}
        onSort={handleSort}
        
        filterState={filters}
        
        // Pass custom style for reconciliation
        getDefaultStyle={getReconciliationStyle}
        getCellOverrideStyle={getReconciliationCellStyle}
        getCellTooltip={getReconciliationCellTooltip}

        selectedSkus={selectedSkus}
        onSelectRow={handleSelectRow}
        onSelectAll={handleSelectAll}
        onRowDoubleClick={handleRowDoubleClick}
      />

      {/* Edit Modal */}
      <StockCheckEditModal 
        isOpen={!!editingItem}
        onClose={() => setEditingItem(null)}
        stockItem={editingItem}
        systemItem={systemInventory?.find(i => i.sku === editingItem?.sku) || null}
        onSave={handleSaveEdit}
      />

      {/* Bulk Edit Modal */}
      <StockCheckBulkEditModal 
        isOpen={isBulkEditing}
        onClose={() => setIsBulkEditing(false)}
        selectedCount={selectedSkus.size}
        onSave={handleSaveBulkEdit}
      />
    </div>
  );
};
