'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import rawMockData from '@/data/mockData.json';

export type AdminMockData = typeof rawMockData;
export type DashboardPeriod = keyof AdminMockData['kpisByPeriod'];

interface MockModeContextValue {
  useMockData: boolean;
  isHydrated: boolean;
  toggleMockData: () => void;
  setUseMockData: (enabled: boolean) => void;
  mockData: AdminMockData;
}

const STORAGE_KEY = 'incomtec_admin_mock_mode';

const MockModeContext = createContext<MockModeContextValue | undefined>(undefined);

export function MockModeProvider({ children }: { children: React.ReactNode }) {
  const [useMockData, setUseMockDataState] = useState<boolean>(true);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        setUseMockDataState(saved === 'true');
      }
    } catch {
      // ignore storage errors in restricted environments
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const setUseMockData = useCallback((enabled: boolean) => {
    setUseMockDataState(enabled);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
    if (enabled) {
      toast.success('Modo demonstração ativado', {
        description: 'Exibindo dados de exemplo para visualização das telas.',
      });
    } else {
      toast.info('Modo demonstração desativado', {
        description: 'Exibindo apenas os dados reais cadastrados no sistema.',
      });
    }
  }, []);

  const toggleMockData = useCallback(() => {
    setUseMockData(!useMockData);
  }, [useMockData, setUseMockData]);

  return (
    <MockModeContext.Provider
      value={{
        useMockData,
        isHydrated,
        toggleMockData,
        setUseMockData,
        mockData: rawMockData,
      }}
    >
      {children}
    </MockModeContext.Provider>
  );
}

export function useMockMode() {
  const ctx = useContext(MockModeContext);
  if (!ctx) {
    throw new Error('useMockMode deve ser utilizado dentro de MockModeProvider');
  }
  return ctx;
}
