const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;
const EMAIL_TEST_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
const PHONE_REGEX = /(\+?\d{1,4}[-.\s]?)?(\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{3,4}/g;
const SOCIAL_TEST_REGEX =
  /(whatsapp|telegram|insta|instagram|skype|call me at|reach me on|dm me at|my number is|ping me on|phone)/i;

export interface PrivacyInspectionResult {
  isViolation: boolean;
  cleanText: string;
  violations: string[];
  warningMessage: string | null;
}

export function inspectMessageForPrivacy(text: string): PrivacyInspectionResult {
  if (!text || typeof text !== 'string') {
    return { isViolation: false, cleanText: text, violations: [], warningMessage: null };
  }

  const violations: string[] = [];
  let containsViolation = false;

  if (EMAIL_TEST_REGEX.test(text)) {
    violations.push('Direct Email Address');
    containsViolation = true;
  }

  const phoneMatches = text.match(PHONE_REGEX);
  if (phoneMatches) {
    const realPhones = phoneMatches.filter((m) => m.replace(/\D/g, '').length >= 8);
    if (realPhones.length > 0) {
      violations.push('Direct Phone Number');
      containsViolation = true;
    }
  }

  if (SOCIAL_TEST_REGEX.test(text) && /\d/.test(text)) {
    violations.push('External Contact Sharing Intent');
    containsViolation = true;
  }

  const maskedText = text
    .replace(EMAIL_REGEX, ' [EMAIL MASKED FOR PRIVACY] ')
    .replace(PHONE_REGEX, (match) => {
      if (match.replace(/\D/g, '').length >= 8) {
        return ' [PHONE MASKED FOR PRIVACY] ';
      }
      return match;
    });

  return {
    isViolation: containsViolation,
    cleanText: maskedText,
    violations,
    warningMessage: containsViolation
      ? 'OverThink Safety Guard: Off-platform contact sharing is restricted to protect your security and consultation guarantees.'
      : null,
  };
}
