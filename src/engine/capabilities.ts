export interface BrowserCapabilities {
  webgpu: boolean;
  indexedDB: boolean;
  serviceWorker: boolean;
  deviceMemory?: number;
  hardwareConcurrency: number;
  storageQuota?: number;
}

export async function detectCapabilities(): Promise<BrowserCapabilities> {
  const nav = navigator as Navigator & { gpu?: unknown; deviceMemory?: number };
  let storageQuota: number | undefined;
  try {
    const estimate = await navigator.storage?.estimate();
    storageQuota = estimate?.quota;
  } catch {
    // Storage estimates are optional and may be unavailable in private contexts.
  }
  let webgpu = false;
  try {
    const gpu = nav.gpu as { requestAdapter?: () => Promise<unknown | null> } | undefined;
    webgpu = Boolean(await gpu?.requestAdapter?.());
  } catch {
    webgpu = false;
  }
  return {
    webgpu,
    indexedDB: "indexedDB" in window,
    serviceWorker: "serviceWorker" in navigator,
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    storageQuota,
  };
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return "Unavailable";
  return bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}