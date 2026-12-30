import { BroadcastApi, Configuration, NotificationApi } from "@app/async-notification-api";
import { serviceHttp } from "../api/httpClient";
import { mockApiEnabled } from "../api";
import { API_BASE_PATHS } from "./apiConfig";
import { mockNotificationService } from "./mockNotificationService";

const configuration = new Configuration({ basePath: API_BASE_PATHS.notification });

const notificationApi = new NotificationApi(configuration, undefined, serviceHttp);
const broadcastApi = new BroadcastApi(configuration, undefined, serviceHttp);

// async-notification service: the signed-in user's own notifications and broadcasts (the user
// comes from the token). Changes are commands: the service answers 202 { commandId, status } and
// saves the change a moment later, so the screen updates itself. Under `npm run dev:mock` the
// calls go to mockNotificationService.

// POST /notifications/search — { statuses?: ["UNREAD","READ","ARCHIVED"], page?, limit? }
// → { data: [{ id, message, msgType, status, createdAt, … }], total, unread, page, limit }
export const searchNotifications = async (query = {}) =>
  mockApiEnabled ? mockNotificationService.search(query) : notificationApi.searchNotifications(query);

// POST /notifications/read — { ids: [...] } or { all: true } → 202
export const markNotificationsRead = async (selection) =>
  mockApiEnabled ? mockNotificationService.read(selection) : notificationApi.markNotificationsRead(selection);

// POST /notifications/archive — "clear": off the screen, kept in the database. Same bodies → 202
export const archiveNotifications = async (selection) =>
  mockApiEnabled ? mockNotificationService.archive(selection) : notificationApi.archiveNotifications(selection);

// GET /broadcasts/pending → { data }: the broadcasts this user still has to acknowledge, oldest first
export const listPendingBroadcasts = async () =>
  mockApiEnabled ? mockNotificationService.pendingBroadcasts() : broadcastApi.getPendingBroadcasts();

// POST /broadcasts/acknowledge — { id } → 202
export const acknowledgeBroadcast = async (id) =>
  mockApiEnabled ? mockNotificationService.acknowledge(id) : broadcastApi.acknowledgeBroadcast({ id });
