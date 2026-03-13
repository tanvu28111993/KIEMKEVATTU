import React, { useState, useEffect } from 'react';
import { InventoryItem } from '../../../types';
import { X, Save } from 'lucide-react';
import { useMetaDataQuery } from '../../../hooks/useMetaDataQuery';

const numberFormatter = new Intl.NumberFormat('vi-VN');

interface StockCheckEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItem: InventoryItem | null;
  systemItem: InventoryItem | null;
  onSave: (updatedItem: InventoryItem) => void;
}

const EDITABLE_FIELDS: { key: keyof InventoryItem; label: string; type: 'text' | 'number'; metaKey?: string }[] = [
  { key: 'purpose', label: 'Mục Đích', type: 'text', metaKey: 'loaiNhap' },
  { key: 'packetCode', label: 'Kiện Giấy', type: 'text', metaKey: 'kienGiay' },
  { key: 'paperType', label: 'Loại Giấy', type: 'text', metaKey: 'loaiGiay' },
  { key: 'gsm', label: 'Định Lượng', type: 'text' },
  { key: 'supplier', label: 'Nhà Cung Cấp', type: 'text', metaKey: 'ncc' },
  { key: 'manufacturer', label: 'Nhà Sản Xuất', type: 'text', metaKey: 'nsx' },
  { key: 'length', label: 'Lô/Dài (cm)', type: 'number' },
  { key: 'width', label: 'Rộng (cm)', type: 'number' },
  { key: 'weight', label: 'Trọng Lượng', type: 'number' },
  { key: 'quantity', label: 'Số Lượng', type: 'number' },
  { key: 'location', label: 'Vị Trí Hàng', type: 'text' },
];

export const StockCheckEditModal: React.FC<StockCheckEditModalProps> = ({
  isOpen,
  onClose,
  stockItem,
  systemItem,
  onSave,
}) => {
  const [formData, setFormData] = useState<Partial<InventoryItem>>({});
  const { data: metadata } = useMetaDataQuery();

  useEffect(() => {
    if (stockItem) {
      setFormData({ ...stockItem });
    }
  }, [stockItem]);

  if (!isOpen || !stockItem) return null;

  const handleChange = (key: keyof InventoryItem, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = () => {
    onSave(formData as InventoryItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-gray-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-slate-800/50">
          <div>
            <h2 className="text-lg font-bold text-white">Chỉnh Sửa Dữ Liệu Kiểm Kê</h2>
            <p className="text-sm text-gray-400 mt-1">SKU: <span className="text-blue-400 font-mono">{stockItem.sku}</span></p>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <div className="grid grid-cols-[1fr_1fr_1fr] gap-4 mb-4 px-4 py-2 bg-slate-800/50 rounded-lg border border-gray-800 text-sm font-semibold text-gray-300">
            <div>Trường Dữ Liệu</div>
            <div>Tồn Kho Hệ Thống</div>
            <div>Dữ Liệu Kiểm Kê (Sửa)</div>
          </div>

          <div className="space-y-3">
            {EDITABLE_FIELDS.map((field) => {
              const sysVal = systemItem ? systemItem[field.key] : '';
              let displaySysVal = sysVal;
              if (field.type === 'number' && sysVal !== null && sysVal !== undefined && sysVal !== '') {
                const num = Number(sysVal);
                if (!isNaN(num)) displaySysVal = numberFormatter.format(num);
              }

              const stockVal = formData[field.key];
              const isDiff = String(sysVal || '') !== String(stockVal || '');

              return (
                <div key={field.key} className={`grid grid-cols-[1fr_1fr_1fr] gap-4 items-center px-4 py-3 rounded-lg border ${isDiff ? 'bg-brand-orange/5 border-brand-orange/30' : 'bg-slate-800/20 border-gray-800/50'}`}>
                  <div className="text-sm font-medium text-gray-300">
                    {field.label}
                  </div>
                  
                  <div className="text-sm text-gray-400 font-mono bg-slate-900/50 px-3 py-2 rounded border border-gray-800/50 truncate">
                    {displaySysVal !== null && displaySysVal !== undefined && displaySysVal !== '' ? String(displaySysVal) : <span className="text-gray-600 italic">Trống</span>}
                  </div>
                  
                  <div>
                    {field.metaKey && metadata && metadata[field.metaKey as keyof typeof metadata] ? (
                      <select
                        value={stockVal !== null && stockVal !== undefined ? String(stockVal) : ''}
                        onChange={(e) => handleChange(field.key, e.target.value)}
                        className={`w-full bg-slate-900 border ${isDiff ? 'border-brand-orange/50 focus:border-brand-orange focus:ring-brand-orange/20' : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/20'} rounded px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 transition-all`}
                      >
                        <option value="">-- Chọn {field.label} --</option>
                        {metadata[field.metaKey as keyof typeof metadata].map((opt, idx) => (
                          <option key={idx} value={opt[0]}>{opt[0]}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === 'number' ? 'number' : 'text'}
                        value={stockVal !== null && stockVal !== undefined ? String(stockVal) : ''}
                        onChange={(e) => handleChange(field.key, e.target.value)}
                        className={`w-full bg-slate-900 border ${isDiff ? 'border-brand-orange/50 focus:border-brand-orange focus:ring-brand-orange/20' : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/20'} rounded px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 transition-all`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 bg-slate-800/50 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
          >
            Hủy Bỏ
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg shadow-lg shadow-blue-900/20 transition-all"
          >
            <Save size={16} />
            Lưu Thay Đổi
          </button>
        </div>

      </div>
    </div>
  );
};
