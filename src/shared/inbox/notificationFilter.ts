import {CUSTOMER_NOTIFICATION_FILTER} from '../../features/Goodies/notifications';

/** The same customer-only scope must drive both the notification list and dock badges.
 * Business team chat alerts carry a business_id; buyer chat alerts carry a store_id.
 * vendor_id has a generated default, including on buyer alerts: it is not a role discriminator.
 * Connection-follow activity belongs to Connections, not the Main activity hub. */
export const MAIN_NOTIFICATION_FILTER = `and(${CUSTOMER_NOTIFICATION_FILTER},or(notification_type.is.null,notification_type.neq.connection_follow),or(notification_type.is.null,notification_type.neq.store_message,metadata->>business_id.is.null))`;
