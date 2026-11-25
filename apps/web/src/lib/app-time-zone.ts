export const DEFAULT_APP_TIME_ZONE = 'America/Mexico_City';

/**
 * The clinic's time zone, fixed at build time so the server render and the browser agree on
 * "today" and on every displayed date, whatever the zone of the machine or the visitor.
 */
export const APP_TIME_ZONE = process.env.NEXT_PUBLIC_APP_TIME_ZONE || DEFAULT_APP_TIME_ZONE;
