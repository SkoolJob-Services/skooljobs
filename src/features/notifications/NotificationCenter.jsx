import { BroadcastDialog } from "./BroadcastDialog";

/** What notifications show over any page of a layout. (Short messages: NotificationToasts in App.) */
export function NotificationCenter({ center }) {
  return <BroadcastDialog broadcasts={center.broadcasts} onAcknowledge={center.acknowledge} />;
}
