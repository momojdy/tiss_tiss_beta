import {CUSTOMER_NOTIFICATION_FILTER} from '../../features/Goodies/notifications';

/** The same customer-only scope must drive both the notification list and dock badges.
 * Business team chat alerts carry a business_id; buyer chat alerts carry a store_id.
 * Connection-follow activity belongs to Connections, not the Main activity hub. */
export const MAIN_NOTIFICATION_FILTER = `and(${CUSTOMER_NOTIFICATION_FILTER},or(vendor_id.is.null,notification_type.in.(friend_request,friend_accepted)),or(notification_type.is.null,notification_type.neq.connection_follow),or(notification_type.is.null,notification_type.neq.store_message,metadata->>business_id.is.null))`;
