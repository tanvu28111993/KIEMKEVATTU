import { useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL, QUERY_KEYS } from '../utils/constants';
import { InventoryItem } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useCallback } from 'react';
import { WorkerService } from '../services/worker';

const fetchStockCheckData = async (): Promise<InventoryItem[]> => {
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            mode: 'no-cors', // Google Apps Script requires no-cors for simple requests, but we use redirect
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                action: 'getKiemKe'
            })
        });

        // Handle opaque response from no-cors if needed, but typically we use a redirect method or JSONP in older GAS.
        // Modern GAS web apps with 'Anyone' access return JSON directly but might follow redirects.
        // However, standard fetch in browser to GAS often requires handling redirects.
        // For simplicity in this template, we assume the standard fetch wrapper or direct fetch works if CORS is handled by GAS.
        // BUT, GAS usually returns 302. The browser handles 302 automatically.
        // The issue is CORS. 'Content-Type': 'application/json' triggers preflight which GAS doesn't support.
        // So we use x-www-form-urlencoded.

        // Actually, to get data back, we need to use the redirect URL or standard fetch if the GAS script is deployed correctly.
        // Let's use the same pattern as InventoryService if it exists, or raw fetch.
        
        // RE-IMPLEMENTING RAW FETCH PATTERN COMPATIBLE WITH GAS
        const params = new URLSearchParams();
        params.append('action', 'getKiemKe');
        
        const res = await fetch(`${API_URL}?${params.toString()}`);
        if (!res.ok) throw new Error('Network response was not ok');
        
        const json = await res.json();
        
        if (json.success === false) {
            throw new Error(json.message || 'Failed to fetch data');
        }
        
        if (!json.data) return [];
        
        // Transform data using Worker to avoid blocking UI
        return await WorkerService.transformData(json.data);
        
    } catch (error) {
        console.error("Fetch Stock Check Error:", error);
        throw error;
    }
};

export const useStockCheckQuery = () => {
  const { addToast } = useToast();

  const query = useQuery<InventoryItem[]>({
    queryKey: QUERY_KEYS.STOCK_CHECK,
    queryFn: fetchStockCheckData,
    staleTime: 1000 * 60 * 5, 
  });

  const refresh = useCallback(async () => {
      const res = await query.refetch();
      if (res.isSuccess) {
          addToast("Cập nhật dữ liệu kiểm kê thành công", "success");
      } else if (res.isError) {
          addToast("Lỗi kết nối máy chủ", "error");
      }
  }, [query, addToast]);

  return {
    stockCheckData: query.data || [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refresh
  };
};
