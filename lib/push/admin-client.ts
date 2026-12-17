// Browser side of admin notifications (new subscribers, Instagram requests). See lib/push/client.ts.

import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push/client";

export const adminPushSupported = pushSupported;
export const adminPushEnabled = pushEnabled;
export const enableAdminPush = () => enablePush("/api/push/admin");
export const disableAdminPush = () => disablePush("/api/push/admin");
