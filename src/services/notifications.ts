import { getLakeConfig } from '../data/lakesRegistry';
import type { PartyInvite } from './partyService';

export type NotifPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotifPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as NotifPermissionState;
}

export async function requestNotificationPermission(): Promise<NotifPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return res as NotifPermissionState;
  } catch {
    return getNotificationPermission();
  }
}

export async function showPartyInviteNotification(invite: PartyInvite): Promise<void> {
  if (getNotificationPermission() !== 'granted') return;
  const lakeName = getLakeConfig(invite.lakeId).name;
  const title = 'Tevzavi · Party Invite';
  const body = `${invite.inviterName} invited you to "${invite.partyName}" on ${lakeName}`;
  const options: NotificationOptions = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: `party_invite_${invite.id}`,
    data: { inviteId: invite.id, partyId: invite.partyId },
  };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fall through to window Notification
  }
  try {
    new Notification(title, options);
  } catch {
    // Ignore environments where Notification constructor is blocked
  }
}
