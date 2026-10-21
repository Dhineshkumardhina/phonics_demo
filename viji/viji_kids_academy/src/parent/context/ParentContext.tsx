import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ParentService } from '../../services/parentService';
import type { ParentChild } from '../../services/parentService';

interface ParentContextType {
  children: ParentChild[];
  activeChild: ParentChild | null;
  activeChildId: string | null;
  setActiveChildId: (id: string) => void;
  loading: boolean;
  error: string | null;
  refreshChildren: () => Promise<void>;
}

const ParentContext = createContext<ParentContextType | undefined>(undefined);

export const ParentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [childrenList, setChildrenList] = useState<ParentChild[]>(() => {
    return ParentService.getCachedChildren() || [];
  });
  const [activeChildId, setActiveChildIdState] = useState<string | null>(() => {
    return localStorage.getItem('vka_parent_active_child_id');
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return !(ParentService.getCachedChildren()?.length);
  });
  const [error, setError] = useState<string | null>(null);

  const fetchChildren = useCallback(async () => {
    try {
      const cached = ParentService.getCachedChildren();
      if (cached && cached.length > 0) {
        setChildrenList(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError(null);
      const list = await ParentService.getChildren();
      setChildrenList(list);

      if (list.length > 0) {
        // If stored active child ID is valid, keep it; otherwise default to first child
        const currentSaved = localStorage.getItem('vka_parent_active_child_id');
        const match = list.find((c) => c.id === currentSaved);
        if (match) {
          setActiveChildIdState(match.id);
        } else {
          setActiveChildIdState(list[0].id);
          localStorage.setItem('vka_parent_active_child_id', list[0].id);
        }
      } else {
        setActiveChildIdState(null);
      }
    } catch (err: any) {
      console.error('Failed to load children for parent:', err);
      setError(err?.response?.data?.message || 'Failed to load children records');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  const setActiveChildId = (id: string) => {
    setActiveChildIdState(id);
    localStorage.setItem('vka_parent_active_child_id', id);
  };

  const activeChild = childrenList.find((c) => c.id === activeChildId) || childrenList[0] || null;

  return (
    <ParentContext.Provider
      value={{
        children: childrenList,
        activeChild,
        activeChildId: activeChild?.id || null,
        setActiveChildId,
        loading,
        error,
        refreshChildren: fetchChildren,
      }}
    >
      {children}
    </ParentContext.Provider>
  );
};

export const useParent = (): ParentContextType => {
  const context = useContext(ParentContext);
  if (!context) {
    throw new Error('useParent must be used within a ParentProvider');
  }
  return context;
};
