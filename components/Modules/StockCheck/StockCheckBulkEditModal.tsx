import React, { useState } from 'react';
import { InventoryItem } from '../../../types';
import { X, Save, AlertCircle } from 'lucide-react';
import { useMetaDataQuery } from '../../../hooks/useMetaDataQuery';

interface StockCheckBulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCount: number;
  onSave: (updates: Partial<InventoryItem>) => void;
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

export const StockCheckBulkEditModal: React.FC<StockCheckBulkEditModalProps> = ({
  isOpen,
  onClose,
  selectedCount,
  onSave,
}) => {
  const [formData, setFormData] = useState<Partial<InventoryItem>>({});
  const { data: metadata } = useMetaDataQuery();

  if (!isOpen) return null;

  const handleChange = (key: keyof InventoryItem, value: string) => {
    setFormData((prev) => {
      const newData = { ...prev, [key]: value };
      // If value is empty, remove it from updates so we don't overwrite with empty string unless intended
      // Actually, let's allow empty string if they want to clear it, but maybe better to have a checkbox to enable editing a field.
      // For simplicity, if it's not undefined, it will be updated.
      return newData;
    });
  };

  const handleSave = () => {
    // Only pass fields that have been modified (exist in formData)
    onSave(formData);
    setFormData({}); // Reset
    onClose();
  };

  const handleClose = () => {
    setFormData({});
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border border-gray-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-slate-800/50">
          <div>
            <h2 className="text-lg font-bold text-white">Sửa</h2>
            <p className="text-sm text-brand-orange mt-1">Đang chọn {selectedCount} dòng để sửa</p>
          </div>
          <button 
            onClick={handleClose}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <div className="mb-6 p-4 bg-blue-900/20 border border-blue-800/50 rounded-lg flex gap-3 items-start">
            <AlertCircle className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-sm text-blue-200">
              <p className="font-semibold mb-1">Lưu ý khi sửa hàng loạt:</p>
              <ul className="list-disc pl-4 space-y-1 text-blue-300/80">
                <li>Chỉ những trường bạn nhập dữ liệu mới được cập nhật.</li>
                <li>Các trường để trống sẽ giữ nguyên giá trị cũ của từng dòng.</li>
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            {EDITABLE_FIELDS.map((field) => {
              const val = formData[field.key];
              const hasValue = val !== undefined && val !== '';

              return (
                <div key={field.key} className={`grid grid-cols-[1fr_2fr] gap-4 items-center px-4 py-3 rounded-lg border transition-colors ${hasValue ? 'bg-blue-900/10 border-blue-800/50' : 'bg-slate-800/20 border-gray-800/50'}`}>
                  <div className="text-sm font-medium text-gray-300">
                    {field.label}
                  </div>
                  
                  <div>
                    {field.metaKey && metadata && metadata[field.metaKey as keyof typeof metadata] ? (
                      <select
                        value={val !== undefined ? String(val) : ''}
                        onChange={(e) => handleChange(field.key, e.target.value)}
                        className={`w-full bg-slate-900 border ${hasValue ? 'border-blue-500/50 focus:border-blue-500 focus:ring-blue-500/20' : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/20'} rounded px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 transition-all`}
                      >
                        <option value="">-- Để trống nếu không đổi --</option>
                        {metadata[field.metaKey as keyof typeof metadata].map((opt, idx) => (
                          <option key={idx} value={opt[0]}>{opt[0]}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === 'number' ? 'number' : 'text'}
                        value={val !== undefined ? String(val) : ''}
                        onChange={(e) => handleChange(field.key, e.target.value)}
                        placeholder="Để trống nếu không đổi..."
                        className={`w-full bg-slate-900 border ${hasValue ? 'border-blue-500/50 focus:border-blue-500 focus:ring-blue-500/20' : 'border-gray-700 focus:border-blue-500 focus:ring-blue-500/20'} rounded px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 transition-all`}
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
            onClick={handleClose}
            className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
          >
            Hủy Bỏ
          </button>
          <button
            onClick={handleSave}
            disabled={Object.keys(formData).filter(k => formData[k as keyof InventoryItem] !== '').length === 0}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-gray-400 text-white text-sm font-medium rounded-lg shadow-lg shadow-blue-900/20 transition-all"
          >
            <Save size={16} />
            Áp Dụng Cho {selectedCount} Dòng
          </button>
        </div>

      </div>
    </div>
  );
};
