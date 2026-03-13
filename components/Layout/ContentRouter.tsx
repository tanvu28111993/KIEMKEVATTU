import React, { Suspense, lazy, useState, useEffect } from 'react';
import { MenuId } from '../../types';
import { ModuleLoader } from '../UI/ModuleLoader';
import { ErrorBoundary } from '../UI/ErrorBoundary';

// --- Code Splitting (Lazy Loading) ---
// Updated paths to standardized folder structure
const InventoryManager = lazy(() => import('../Modules/Inventory/InventoryManager').then(m => ({ default: m.InventoryManager })));
const StockCheckManager = lazy(() => import('../Modules/StockCheck/StockCheckManager').then(m => ({ default: m.StockCheckManager })));

// Optimization: Define route map statically outside component
// This prevents object recreation on every render and keeps the component pure
const ROUTE_COMPONENTS: Partial<Record<MenuId, React.LazyExoticComponent<React.FC>>> = {
  INVENTORY: InventoryManager,
  STOCK_CHECK: StockCheckManager,
};

interface ContentRouterProps {
  currentMenu: MenuId;
}

export const ContentRouter: React.FC<ContentRouterProps> = React.memo(({ currentMenu }) => {
  const Component = ROUTE_COMPONENTS[currentMenu];
  
  // Track which menus have been visited to lazy load them
  const [visitedMenus, setVisitedMenus] = useState<Set<MenuId>>(new Set([currentMenu]));

  useEffect(() => {
    setVisitedMenus(prev => {
      if (prev.has(currentMenu)) return prev;
      const next = new Set(prev);
      next.add(currentMenu);
      return next;
    });
  }, [currentMenu]);

  return (
    <>
      {Array.from(visitedMenus).map((menuId: MenuId) => {
        const Component = ROUTE_COMPONENTS[menuId];
        if (!Component) return null;

        // Determine visibility
        const isActive = currentMenu === menuId;

        return (
          <div 
            key={menuId} 
            className={isActive ? 'h-full flex-1 flex flex-col min-h-0' : 'hidden'}
            // Optimization: Use content-visibility to skip rendering work when hidden
            style={!isActive ? { contentVisibility: 'hidden' } : undefined}
          >
            <Suspense fallback={<ModuleLoader />}>
              <ErrorBoundary resetKey={menuId}>
                <Component />
              </ErrorBoundary>
            </Suspense>
          </div>
        );
      })}
    </>
  );
});