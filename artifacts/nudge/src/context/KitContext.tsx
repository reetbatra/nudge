import React, { createContext, useContext, useState } from 'react';
import type { CreateJobInput } from '@workspace/api-client-react';

export interface ExtendedKitInput extends CreateJobInput {
  imageBase64?: string;
  jobTrackOverride?: string;
}

interface KitContextType {
  inputPayload: ExtendedKitInput | null;
  setInputPayload: (payload: ExtendedKitInput | null) => void;
}

export const KitContext = createContext<KitContextType>({
  inputPayload: null,
  setInputPayload: () => {},
});

export const KitProvider = ({ children }: { children: React.ReactNode }) => {
  const [inputPayload, setInputPayload] = useState<ExtendedKitInput | null>(null);

  return (
    <KitContext.Provider value={{ inputPayload, setInputPayload }}>
      {children}
    </KitContext.Provider>
  );
};

export const useKitContext = () => useContext(KitContext);
