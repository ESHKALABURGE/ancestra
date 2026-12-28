import type { ReactNode } from "react";
import { NotificationsPane, type NotificationView } from "../ui-kit";

export interface NotificationsScreenProps {
  /** Live notices from the server (`undefined` while loading). */
  items?: readonly NotificationView[];
  /** Current time in milliseconds for relative timestamps (`5m ago`). */
  now?: number;
  /** Opens what a notice is about: the feed or the challenge. */
  onSelect?: (item: NotificationView) => void;
  onMarkAllRead?: () => void;
  /** What stands under the list. */
  children?: ReactNode;
}

/** The notices as a page of its own: the same list as the one the bell opens over a page. */
export const NotificationsScreen = (props: NotificationsScreenProps) => <NotificationsPane {...props} className="anc-notifs--page" />;
