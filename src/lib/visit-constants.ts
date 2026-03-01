/**
 * Visit request and status token timing. Kept in sync so the status token
 * stays valid for the life of the pending request plus a small buffer.
 */

/** How long a pending visit request stays valid before being marked expired (minutes). */
export const VISIT_PENDING_MINUTES = 2;

/** Same as above in milliseconds. */
export const VISIT_PENDING_MS = VISIT_PENDING_MINUTES * 60 * 1000;

/** Extra time for the status token so the client can poll once more after the request expires. */
export const VISIT_STATUS_TOKEN_BUFFER_MS = 30 * 1000;

/** Status token TTL = time before request expires + buffer. */
export const VISIT_STATUS_TOKEN_TTL_MS = VISIT_PENDING_MS + VISIT_STATUS_TOKEN_BUFFER_MS;
