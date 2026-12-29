import { serviceHttp } from "../../api/httpClient";
import { config } from "../../config/env";
import { API_BASE_PATHS } from "../../services/apiConfig";
import { createLists, isListsPayload } from "./lists";

/**
 * The dropdown lists of each module, from that module's own service. The service reads them from
 * system-configuration (one ListOfValues row per service) for the caller's tenant; the app never
 * calls system-configuration and has no built-in copy.
 *
 * - Loaded once per session; a failed load is tried again the next time a screen needs it.
 * - The last good copy stays on the device and is used while loading or when offline.
 * - `npm run dev:mock` uses src/mocks/lists (never part of a production build).
 *
 * Called directly until the generated clients are republished with ListsApi, like the other
 * endpoints in src/services that are newer than their client.
 */
const ENDPOINTS = {
  teacher: () => `${API_BASE_PATHS.teacherProfile}/teachers/config`,
  school: () => `${API_BASE_PATHS.schoolProfile}/school-profiles/config`,
  // Also without a login (public job search): the tenant goes as X-Tenant-Id.
  job: () => `${API_BASE_PATHS.job}/jobs/config`,
  application: () => `${API_BASE_PATHS.application}/applications/config`,
};

const cacheKey = (module) => `skooljobs.lists:${config.tenantCode ?? "default"}:${module}`;

export function readCachedLists(module) {
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(module)) || "null");
    return isListsPayload(raw) ? createLists(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedLists(module, raw) {
  try {
    localStorage.setItem(cacheKey(module), JSON.stringify(raw));
  } catch {
    // storage full or blocked: the in-memory copy still works
  }
}

async function fetchLists(module) {
  if (import.meta.env.DEV && config.useMockApi) {
    return (await import(`../../mocks/lists/${module}.json`)).default;
  }
  const { data } = await serviceHttp.get(ENDPOINTS[module]());
  return data;
}

const loaded = new Map();

export function loadLists(module) {
  let pending = loaded.get(module);
  if (!pending) {
    pending = fetchLists(module).then((raw) => {
      if (!isListsPayload(raw)) throw new Error(`The ${module} lists are empty.`);
      writeCachedLists(module, raw);
      return createLists(raw);
    });
    pending.catch(() => loaded.delete(module));
    loaded.set(module, pending);
  }
  return pending;
}
