import { useEffect } from 'react';
import { lockAsync, OrientationLock } from 'expo-screen-orientation';

let pending = Promise.resolve();

function requestOrientation(orientation: OrientationLock) {
  // A quick Back or reopen must finish with the orientation of the latest screen.
  pending = pending.then(() => lockAsync(orientation)).catch(() => {
    // The editor also fits windows where the system declines a rotation.
  });
}

export function useSignatureOrientation(active: boolean) {
  useEffect(() => {
    if (!active) return;
    requestOrientation(OrientationLock.LANDSCAPE);
    return () => requestOrientation(OrientationLock.PORTRAIT_UP);
  }, [active]);
}
