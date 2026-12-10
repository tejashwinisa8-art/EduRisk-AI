import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { DatasetListItem, SchemaResponse } from '../types';

interface AppContextValue {
  datasets: DatasetListItem[];
  activeDataset: DatasetListItem | null;
  algorithm: string;
  setAlgorithm: (algo: string) => void;
  schema: SchemaResponse | null;
  refreshDatasets: () => Promise<void>;
  selectDataset: (id: string) => Promise<void>;
  backendConnected: boolean;
  dataVersion: number;
  bumpDataVersion: () => void;
}

const AppContext = createContext<AppContextValue>({} as AppContextValue);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [datasets, setDatasets] = useState<DatasetListItem[]>([]);
  const [algorithm, setAlgorithm] = useState<string>('random_forest');
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [backendConnected, setBackendConnected] = useState<boolean>(true);
  const [dataVersion, setDataVersion] = useState<number>(0);

  const bumpDataVersion = useCallback(() => setDataVersion((v) => v + 1), []);

  const refreshDatasets = useCallback(async () => {
    try {
      const [dsRes, schemaRes] = await Promise.all([api.listDatasets(), api.schema()]);
      setDatasets(dsRes.datasets);
      setSchema(schemaRes);
      setBackendConnected(true);
    } catch {
      setBackendConnected(false);
    }
  }, []);

  useEffect(() => {
    refreshDatasets();
  }, [refreshDatasets]);

  const selectDataset = useCallback(
    async (id: string) => {
      await api.selectDataset(id);
      await refreshDatasets();
      bumpDataVersion();
    },
    [refreshDatasets, bumpDataVersion]
  );

  const activeDataset = datasets.find((d) => d.active) || datasets[0] || null;

  return (
    <AppContext.Provider
      value={{
        datasets,
        activeDataset,
        algorithm,
        setAlgorithm,
        schema,
        refreshDatasets,
        selectDataset,
        backendConnected,
        dataVersion,
        bumpDataVersion,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
