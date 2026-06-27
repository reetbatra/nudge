import React, { createContext, useContext, useState } from 'react';
import type { KitInput } from '@workspace/api-client-react/src/generated/api.schemas';

interface KitContextType {
  inputPayload: KitInput | null;
  setInputPayload: (payload: KitInput | null) => void;
}

export const KitContext = createContext<KitContextType>({
  inputPayload: null,
  setInputPayload: () => {},
});

export const KitProvider = ({ children }: { children: React.ReactNode }) => {
  const [inputPayload, setInputPayload] = useState<KitInput | null>(null);

  return (
    <KitContext.Provider value={{ inputPayload, setInputPayload }}>
      {children}
    </KitContext.Provider>
  );
};

export const useKitContext = () => useContext(KitContext);
