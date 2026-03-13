import React, { useCallback } from 'react';
import { InventoryItem, ColumnConfig } from '../../../types';
import { getTransactionStyle } from '../../../utils/inventoryColumnConfig';

export interface InventoryRowProps {
    item: InventoryItem;
    index: number;
    columns: ColumnConfig<InventoryItem>[];
    colWidths: Record<string, number>;
    searchColumn: string;
    showPendingOut: boolean;
    rowHeight: number;
    isActive?: boolean;
    onRowClick?: () => void;
    onRowDoubleClick?: (item: InventoryItem) => void;
    getDefaultStyle?: (item: InventoryItem, isPendingOut: boolean) => string;
    getCellOverrideStyle?: (item: InventoryItem, columnKey: string) => string | undefined;
    getCellTooltip?: (item: InventoryItem, columnKey: string) => string | undefined;
    // Selection
    isSelected?: boolean;
    onSelectRow?: (sku: string) => void;
    isDuplicate?: boolean;
}

export const InventoryRow = React.memo(({ 
    item, index, columns, colWidths, searchColumn, showPendingOut, rowHeight, isActive = false, onRowClick, onRowDoubleClick, getDefaultStyle, getCellOverrideStyle, getCellTooltip,
    isSelected, onSelectRow, isDuplicate
}: InventoryRowProps) => {
    const hasPendingOut = item.pendingOut && String(item.pendingOut).trim() !== '';
    const isPendingOutRow = showPendingOut && hasPendingOut;

    const transactionStyle = getTransactionStyle(item);

    // Optimization: Define handlers to prevent inline function creation in JSX
    const handleDoubleClick = useCallback(() => {
        if (onRowDoubleClick) {
            onRowDoubleClick(item);
        }
    }, [onRowDoubleClick, item]);

    const handleClick = useCallback(() => {
        if (onRowClick) {
            onRowClick();
        }
    }, [onRowClick]);

    const handleCheckboxChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        // Stop propagation is handled by the parent td onClick if needed, 
        // but generally safer to keep interaction logic clear
        if (onSelectRow) {
            onSelectRow(item.sku);
        }
    }, [onSelectRow, item.sku]);

    const handleCheckboxClick = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
    }, []);

    return (
        <tr 
            style={{ 
                height: rowHeight,
                // CSS Optimization: Giúp trình duyệt không tính toán layout cho row bị ẩn
                contentVisibility: 'auto', 
                containIntrinsicSize: `${rowHeight}px` 
            }}
            role="row"
            aria-rowindex={index + 1}
            aria-selected={isActive}
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            className={`
            transition-all duration-75 group border-l-4 cursor-pointer
            ${isActive 
                ? 'bg-blue-600/30 border-l-blue-400 ring-1 ring-inset ring-blue-500/50 z-10 relative' 
                : isSelected
                    ? 'bg-brand-purple/30 border-l-brand-purple' // Highlight selected row
                    : isDuplicate
                        ? 'bg-red-900/40 border-l-red-500' // Highlight duplicate row
                        : `border-transparent hover:bg-blue-600/20 hover:border-l-blue-500 ${index % 2 === 0 ? '' : 'bg-slate-800/30'}`
            }
            `}
        >
            {/* Checkbox Cell */}
            {onSelectRow && (
                <td 
                    className="px-2 py-0 border-r border-gray-800 sticky left-0 z-10 bg-inherit text-center" 
                    onClick={handleCheckboxClick}
                >
                    <input 
                        type="checkbox"
                        checked={isSelected}
                        onChange={handleCheckboxChange}
                        className="w-4 h-4 rounded border-gray-600 text-brand-purple focus:ring-brand-purple bg-slate-800 cursor-pointer accent-brand-purple"
                    />
                </td>
            )}

            {columns.map((col, colIndex) => {
                const accessor = col.accessor as string;
                const value = item[col.accessor];
                const isSelectedColumn = searchColumn === accessor;

                let cellClass = '';
                const overrideStyle = getCellOverrideStyle?.(item, accessor);

                if (overrideStyle) {
                    cellClass = overrideStyle;
                } else if (transactionStyle) {
                    cellClass = transactionStyle;
                } else if (col.getCellStyle) {
                    cellClass = col.getCellStyle(item, index % 2 !== 0, isPendingOutRow);
                } else if (getDefaultStyle) {
                    cellClass = getDefaultStyle(item, isPendingOutRow);
                } else {
                    cellClass = 'text-gray-300 font-bold';
                }

                let displayValue = value !== null && value !== undefined ? String(value) : "";
                if (col.format) {
                    displayValue = String(col.format(value));
                }

                const tooltip = getCellTooltip?.(item, accessor);

                return (
                    <td 
                    key={colIndex} 
                    role="gridcell"
                    title={tooltip}
                    style={{ width: colWidths[accessor], minWidth: colWidths[accessor] }}
                    className={`
                        px-4 py-0 text-sm whitespace-nowrap border-r border-gray-800 group-hover:border-gray-700 overflow-hidden
                        ${cellClass}
                        ${isSelectedColumn && !isActive ? 'bg-brand-red/10' : ''}
                        ${col.isNumeric ? 'text-right' : 'text-left'}
                    `}
                    >
                    <div className="flex items-center h-full w-full">
                        <span className={`w-full truncate ${col.isNumeric ? 'text-right' : 'text-left'}`}>
                        {displayValue}
                        </span>
                    </div>
                    </td>
                );
            })}
        </tr>
    );
});