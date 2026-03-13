import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface InventoryViewState {
  searchTerm: string;
  searchColumn: string;
  showPendingOut: boolean;
  reconciliationMode?: boolean;
}

interface UIState {
  // Inventory State
  inventoryViewState: InventoryViewState;
  setInventoryViewState: (state: Partial<InventoryViewState>) => void;
  resetInventoryState: () => void;
  
  // Stock Check State
  stockCheckViewState: InventoryViewState;
  setStockCheckViewState: (state: Partial<InventoryViewState>) => void;
  resetStockCheckState: () => void;
}

const DEFAULT_INVENTORY_STATE: InventoryViewState = {
  searchTerm: '',
  searchColumn: 'all',
  showPendingOut: false,
  reconciliationMode: false,
};

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      // Inventory Implementation
      inventoryViewState: DEFAULT_INVENTORY_STATE,
      setInventoryViewState: (newState) => 
        set((state) => ({ 
          inventoryViewState: { ...state.inventoryViewState, ...newState } 
        })),
      resetInventoryState: () => set({ inventoryViewState: DEFAULT_INVENTORY_STATE }),
      
      // Stock Check Implementation
      stockCheckViewState: DEFAULT_INVENTORY_STATE,
      setStockCheckViewState: (newState) => 
        set((state) => ({ 
          stockCheckViewState: { ...state.stockCheckViewState, ...newState } 
        })),
      resetStockCheckState: () => set({ stockCheckViewState: DEFAULT_INVENTORY_STATE }),
    }),
    {
      name: 'ui-storage-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
          inventoryViewState: state.inventoryViewState,
          stockCheckViewState: state.stockCheckViewState,
      }),
    }
  )
);