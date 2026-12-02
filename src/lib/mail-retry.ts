// Due work is selected by the cron endpoint and checked again inside the atomic claim.
export function dueMail(state: 'state' | 'notification', timestamp: 'updated_at' | 'notification_at', attempts: 'attempts' | 'notification_attempts') {
  return `(${state}='pending' OR
    (${state}='failed' AND ${attempts}<6 AND TIMESTAMPDIFF(SECOND,${timestamp},UTC_TIMESTAMP())>=60*POW(2,${attempts}))
    OR (${state}='sending' AND TIMESTAMPDIFF(SECOND,${timestamp},UTC_TIMESTAMP())>=900))`;
}
