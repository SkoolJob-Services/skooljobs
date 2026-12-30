import { useMemo } from "react";
import { Outlet } from "react-router-dom";
import { NotificationCenter } from "../features/notifications/NotificationCenter";
import { useNotifications } from "../features/notifications/useNotifications";

// Persistent parent of every /school/* route (including the standalone
// /school/profile page) so the notification socket survives navigation
// between them and is closed only when the school area is left or on logout.
const SchoolNotificationLayout = () => {
  const userId = useMemo(() => {
    try {
      const { id } = JSON.parse(localStorage.getItem("currentUser") || "{}");
      return id ? String(id) : null;
    } catch {
      return null;
    }
  }, []);
  const notifications = useNotifications(userId);

  return (
    <>
      <NotificationCenter center={notifications} />
      <Outlet context={{ notificationCenter: notifications }} />
    </>
  );
};

export default SchoolNotificationLayout;
