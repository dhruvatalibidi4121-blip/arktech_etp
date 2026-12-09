import type { AdvisoryCategory, CropType, FarmerContact, FieldRecord, GrowthStage, SmsStatus, StressLevel } from '../types'

/* ------------------------------------------------------------------ */
/* Bilingual SMS advisory content (Kannada + English)                  */
/* Each farmer receives one SMS carrying the farm-block information    */
/* in both languages so the demo works for Kn and En contacts alike.   */
/* ------------------------------------------------------------------ */

const CROP_KN: Record<CropType, string> = {
  Sugarcane: 'ಕಬ್ಬು',
  Rice: 'ಭತ್ತ',
  'Fallow Land': 'ಒಡ್ಡು ಭೂಮಿ',
  'Other Crops': 'ಇತರ ಬೆಳೆಗಳು',
}

const STAGE_KN: Record<GrowthStage, string> = {
  'Sowing / Emergence': 'ಬಿತ್ತನೆ ಹಂತ',
  'Vegetative Growth': 'ಬೆಳವಣಿಗೆ ಹಂತ',
  Flowering: 'ಹೂ ಹಂತ',
  Maturity: 'ಪಕ್ವ ಹಂತ',
  Harvest: 'ಕೊಯ್ಲು ಹಂತ',
}

const STRESS_KN: Record<StressLevel, string> = {
  Healthy: 'ಆರೋಗ್ಯಕರ',
  'Mild Stress': 'ಸ್ವಲ್ಪ ಒತ್ತಡ',
  'Moderate Stress': 'ಮಧ್ಯಮ ಒತ್ತಡ',
  'Severe Stress': 'ತೀವ್ರ ಒತ್ತಡ',
}

const ADVISORY_KN: Record<AdvisoryCategory, string> = {
  None: 'ಅಗತ್ಯವಿಲ್ಲ',
  Light: 'ಸ್ವಲ್ಪ ನೀರಾವರಿ',
  Moderate: 'ಮಧ್ಯಮ',
  Urgent: 'ತುರ್ತು',
}

function kannadaAction(advisory: AdvisoryCategory, irrigationReq: number): string {
  if (advisory === 'None')
    return 'ಮಣ್ಣಿನ ತೇವಾಂಶ ಸಾಲದು. ಈ 8 ದಿನದ ಅವಧಿಯಲ್ಲಿ ನೀರಾವರಿ ಅಗತ್ಯವಿಲ್ಲ.'
  if (advisory === 'Light')
    return `ಸುಮಾರು ${irrigationReq} ಮಿಮೀ ಪೂರಕ ನೀರಾವರಿ ನೀಡಿ.`
  if (advisory === 'Moderate')
    return `ಸುಮಾರು ${irrigationReq} ಮಿಮೀ ನೀರಾವರಿಯನ್ನು 4 ದಿನದೊಳಗೆ ನೀಡಿ.`
  return `ತುರ್ತು! ಬೆಳೆ ಹಾನಿ ತಪ್ಪಿಸಲು ಈಗಲೇ ${irrigationReq} ಮಿಮೀ ನೀರಾವರಿ ನೀಡಿ.`
}

/** Compose the bilingual SMS a farmer receives for his field block */
export function buildSmsMessage(field: FieldRecord, contact?: FarmerContact): string {
  const acres = (field.areaHa * 2.471).toFixed(1)
  const kn = [
    'ARKTECH ಕೃಷಿ ಸಲಹೆ',
    `ಕ್ಷೇತ್ರ ${field.id} · ${field.district}`,
    contact ? `ರೈತ: ${contact.farmer}` : null,
    `ಬೆಳೆ: ${CROP_KN[field.crop]} · ${STAGE_KN[field.stage]} · ${field.areaHa} ಹೆ (${acres} ಎಕರೆ)`,
    `ಸಸ್ಯ ಸ್ಥಿತಿ: ${STRESS_KN[field.stress]}`,
    `ನೀರಿನ ಕೊರತೆ: ${field.waterDeficitMm} ಮಿಮೀ · ನೀರಾವರಿ: ${ADVISORY_KN[field.advisory]}`,
    `ಸಲಹೆ: ${kannadaAction(field.advisory, field.irrigationRequirementMm)}`,
  ].filter(Boolean)
  const en = [
    `Field ${field.id} · ${field.district}`,
    `Crop ${field.crop} (${field.stage}) · ${field.areaHa} ha`,
    `NDVI ${field.indices.ndvi} · Stress ${field.stress}`,
    `8-day water deficit ${field.waterDeficitMm} mm · Advisory ${field.advisory}`,
    `Action: ${field.advisoryText}`,
    `Rain ${field.rainfallMm} mm · ETc ${field.etc} mm/day`,
  ]
  return `${kn.join('\n')}\n--\n${en.join('\n')}\nReply STOP to opt-out`
}

/**
 * GSM-7 messages are 160 chars/segment (153 when concatenated); messages
 * containing non-GSM characters (Kannada, the separator, etc.) use UCS-2
 * at 70 chars/segment (67 when concatenated) - exactly how Twilio bills.
 */
const GSM7 =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
const GSM_EXT = '^{}\\[~]|€'

export function segmentsFor(text: string): number {
  const isUcs2 = [...text].some((ch) => !GSM7.includes(ch) && !GSM_EXT.includes(ch))
  const first = isUcs2 ? 70 : 160
  const next = isUcs2 ? 67 : 153
  return text.length <= first ? 1 : Math.ceil((text.length - first) / next) + 1
}

/** Map a Twilio REST message status onto the dashboard receipt status */
export function mapTwilioStatus(status: string): SmsStatus {
  switch (status) {
    case 'delivered':
      return 'Delivered'
    case 'sent':
      return 'Sent'
    case 'queued':
    case 'accepted':
    case 'scheduled':
      return 'Queued'
    default:
      return 'Failed'
  }
}
