import { Badge, Button, Card, countUnread, NotificationsPane, PixelIcon, type NotificationView } from "../ui-kit";
import { NotificationsScreenStyles } from "./notificationsScreenStyles";

export interface NotificationsScreenProps {
  /** Live notices from the server (`undefined` while loading). */
  items?: readonly NotificationView[];
  /** Current time in milliseconds for relative timestamps (`5m ago`). */
  now?: number;
  onSelect?: (item: NotificationView) => void;
  onMarkAllRead?: () => void;
  onOpenFeed?: () => void;
  onBack?: () => void;
}

/**
 * Full-page Shrine Bell & Notices view for laptop and mobile phone (#124, #174, D-13, D-48, D-82).
 * Pairs a concise Daylight Shrine summary ledger with the live `NotificationsPane`.
 */
export function NotificationsScreen({
  items,
  now,
  onSelect,
  onMarkAllRead,
  onOpenFeed,
  onBack,
}: NotificationsScreenProps) {
  const unread = countUnread(items);
  const total = items?.length ?? 0;

  return (
    <div className="anc-notifs-page" data-notifications-theme="daylight-shrine">
      <NotificationsScreenStyles />
      <Card tone="highlight" className="anc-notifs-banner" aria-label="Shrine Bell Summary">
        <div className="anc-notifs-banner__row">
          <div className="anc-notifs-banner__copy">
            <span className="anc-notifs-banner__eyebrow">
              <PixelIcon name="bell" scale={1} />
              <span>SHRINE BELL LEDGER</span>
            </span>
            <h2 className="anc-notifs-banner__title">Honesty & Challenge Notices</h2>
            <p className="anc-notifs-banner__subtitle">
              Track objections on your entries, replies to your notes, and incoming PvP challenges.
            </p>
          </div>
          <div className="anc-notifs-banner__controls">
            <span className="anc-notifs-banner__pills">
              {items === undefined ? (
                <Badge tone="neutral">Syncing notices</Badge>
              ) : unread > 0 ? (
                <Badge tone="danger">{unread} unread</Badge>
              ) : (
                <Badge tone="success">All caught up</Badge>
              )}
              {items !== undefined && (
                <Badge tone="info">
                  {total} {total === 1 ? "notice" : "notices"}
                </Badge>
              )}
            </span>
            {onOpenFeed && (
              <Button size="small" variant="ghost" onClick={onOpenFeed}>
                Open Feed
              </Button>
            )}
            {onBack && (
              <Button size="small" variant="ghost" onClick={onBack}>
                Back to Tasks
              </Button>
            )}
          </div>
        </div>
      </Card>

      <NotificationsPane
        title="Shrine Bell & Notices"
        className="anc-notifs--screen"
        items={items}
        now={now}
        onSelect={onSelect}
        onMarkAllRead={onMarkAllRead}
      />
    </div>
  );
}
