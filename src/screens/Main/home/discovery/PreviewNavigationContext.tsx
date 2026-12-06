import React, { createContext, useContext, useEffect } from 'react';

type BackRegistration = (handler: () => boolean) => () => void;
export const PreviewBackContext = createContext<BackRegistration>(() => () => undefined);

/** RN Modal owns Android Back; its active inner sheet gets first refusal. */
export function usePreviewOverlayBack(handler: () => boolean): void {
  const register = useContext(PreviewBackContext);
  useEffect(() => register(handler), [handler, register]);
}

export function PreviewBackProvider({ register, children }: { register: BackRegistration; children: React.ReactNode }) {
  return <PreviewBackContext.Provider value={register}>{children}</PreviewBackContext.Provider>;
}
