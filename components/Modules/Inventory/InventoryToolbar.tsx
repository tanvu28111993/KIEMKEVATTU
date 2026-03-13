
import React, { useEffect, useRef } from 'react';
import { Loader2, RefreshCw, Search, Download, Hourglass } from 'lucide-react';
import { InventoryItem, ColumnConfig } from '../../../types';
import { Card } from '../../UI/Card';
import { Input } from '../../UI/Input';
import { Select } from '../../UI/Select';
import { GLOBAL_EVENTS } from '../../../utils/constants';
import { FilterState } from '../../../hooks/useInventoryFilter';

interface InventoryToolbarProps {
  totalWeight: number;
  totalRows: number;
  isPending: boolean;
  isSyncing: boolean;
  
  // Grouped Filter Props
  filterState: FilterState;
  onUpdateFilter: (key: keyof FilterState, value: any) => void;
  
  onRefresh: () => void;
  onExportCSV: () => void;
  
  columns: ColumnConfig<InventoryItem>[];

  // Selection
  selectedCount?: number;
  
  // Custom Actions
  extraActions?: React.ReactNode;
  
  // Feature Flags
  showReconciliationToggle?: boolean;
  onUpdateInventory?: () => void;
}

export const InventoryToolbar: React.FC<InventoryToolbarProps> = ({
  totalWeight,
  totalRows,
  isPending,
  isSyncing,
  filterState,
  onUpdateFilter,
  onRefresh,
  onExportCSV,
  columns,
  selectedCount = 0,
  extraActions,
  showReconciliationToggle = false,
  onUpdateInventory,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Listen for global shortcut Ctrl+F
  useEffect(() => {
    const handleFocus = () => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
    };
    window.addEventListener(GLOBAL_EVENTS.FOCUS_SEARCH, handleFocus);
    return () => window.removeEventListener(GLOBAL_EVENTS.FOCUS_SEARCH, handleFocus);
  }, []);
  
  // Transform columns for Select component
  const columnOptions = [
    { value: 'all', label: 'Tất cả thông tin' },
    ...columns.map(col => ({ value: col.accessor as string, label: col.header }))
  ];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col xl:flex-row gap-4 justify-between items-center w-full">
          {/* Stats Section */}
          <div className="flex items-center gap-2 mr-auto border-r border-gray-800 pr-4">
              <span className="text-sm font-medium text-gray-400">Tổng:</span>
              <span className="text-xl font-bold text-green-500">
                  {totalWeight.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Tấn
              </span>
              <span className="text-xs text-gray-500 ml-2">({totalRows} Dòng)</span>
              {(isPending || isSyncing) && <Loader2 className="w-4 h-4 text-blue-500 animate-spin ml-2" />}
          </div>

          {/* Actions & Filters Section */}
          <div className="flex flex-col md:flex-row gap-3 w-full xl:w-auto items-center">

              {/* Custom Actions (e.g. Reconciliation) */}
              {extraActions}

              {/* Update Inventory Button - Only show in reconciliation mode */}
              {showReconciliationToggle && filterState.reconciliationMode && (
                  <button 
                    disabled={selectedCount === 0}
                    onClick={onUpdateInventory}
                    className={`h-10 px-3 flex items-center gap-2 rounded-lg border transition-all text-sm font-medium whitespace-nowrap shadow-lg ${
                      selectedCount > 0 
                        ? 'bg-brand-orange border-brand-orange text-white shadow-orange-900/20 hover:bg-orange-600 active:scale-95' 
                        : 'bg-slate-800 border-slate-600 text-gray-500 opacity-50 cursor-not-allowed'
                    }`}
                    title="Sửa Kho"
                  >
                      <RefreshCw className="w-4 h-4" /><span className="hidden md:inline">Sửa Kho</span>
                  </button>
              )}

              {/* Reconciliation Mode Toggle - Only show if supported (passed via props or inferred) */}
              {showReconciliationToggle && filterState.reconciliationMode !== undefined && (
                  <button 
                    onClick={() => onUpdateFilter('reconciliationMode', !filterState.reconciliationMode)} 
                    className={`h-10 px-3 flex items-center gap-2 rounded-lg border transition-all text-sm font-medium whitespace-nowrap active:scale-95 ${filterState.reconciliationMode ? 'bg-brand-purple border-brand-purple text-white shadow-lg shadow-purple-900/20' : 'bg-slate-800 border-slate-600 text-gray-400 hover:text-white hover:border-gray-500'}`}
                    title="Chế độ đối soát"
                  >
                      <Hourglass className="w-4 h-4" /><span className="hidden md:inline">Đối Soát</span>
                  </button>
              )}

              <button onClick={onExportCSV} className="h-10 px-3 flex items-center gap-2 bg-blue-600/80 hover:bg-blue-700 border border-blue-500/50 text-white rounded-lg transition-all hover:shadow-lg active:scale-95 whitespace-nowrap">
                  <Download className="w-4 h-4" /><span className="hidden md:inline">CSV</span>
              </button>
              
              <Input 
                ref={searchInputRef}
                icon={Search}
                placeholder="Tìm kiếm... (Ctrl+F)"
                value={filterState.searchTerm}
                onChange={(e) => onUpdateFilter('searchTerm', e.target.value)}
                containerClassName="w-full md:w-[250px]"
              />
              
              <Select 
                options={columnOptions}
                value={filterState.searchColumn}
                onChange={(e) => onUpdateFilter('searchColumn', e.target.value)}
                containerClassName="w-full md:w-[180px]"
              />

              <button 
                onClick={onRefresh} 
                className="h-10 px-4 flex items-center gap-2 bg-blue-600 hover:bg-blue-700 border border-blue-500 text-white rounded-lg transition-all hover:shadow-lg active:scale-95 whitespace-nowrap" 
                disabled={isSyncing}
                title="Làm mới dữ liệu (Ctrl + S)"
              >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} /><span className="hidden md:inline">Làm Mới</span>
              </button>
          </div>
      </div>
    </Card>
  );
};
