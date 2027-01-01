import { useCallback, useEffect, useState } from 'react';

import { publicApi } from '../../api';
import { loadMenu, pickupMessage } from './menu';
import { useResource } from './useResource';

// The menu and cart have the same freshness and cutoff rules.
export function useMenu(vendorId: number, requested?: number) {
  const load = useCallback((signal: AbortSignal) => loadMenu(publicApi, vendorId, signal), [vendorId]);
  const resource = useResource(load, 30_000);
  const deadline = resource.data?.deadline;
  const [, tick] = useState(0);
  useEffect(() => {
    if (deadline === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    function check(end: number) {
      const remaining = end - performance.now();
      if (remaining > 0) timer = setTimeout(check, Math.min(Math.ceil(remaining), 2147483647), end);
      else tick(n => n + 1);
    }
    check(deadline);
    return () => clearTimeout(timer);
  }, [deadline]);
  return { ...resource, message: resource.data && pickupMessage(resource.data, requested) };
}
