// Public surface of features/records — import from '../records'.
export { HistoryPanel } from './HistoryPanel';
export { IdentityGate } from './IdentityGate';
export { RecoveryNotice } from './RecoveryNotice';
export { takeEnrollFragment, type EnrollFragment } from './enrollLink';
export { KEEP_OPTIONS, MAX_NAME_LEN, MAX_ROLE_LEN, MAX_UNIT_LEN, makeEnrollmentLink, needsIdentity, parseEnrollmentCode, type Enrollment, type Identity, type RetentionMode, validateIdentity } from './prefs';
export { backfillCount, enrollDevice, getPrefs, sendBackfill, sendTestRecord, setIdentity, setRetention, startService, unenrollDevice } from './service';
export { type SendResult } from './upload';
export { rejectionMessage, testResultMessage, type Message } from './uploadLabels';
export { useOutboxState, usePrefsState, useServiceVersion } from './useService';
