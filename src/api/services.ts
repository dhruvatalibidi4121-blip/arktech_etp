import type {
  DashboardKpis,
  CropClassSummary,
  ClassificationMeta,
  PhenologyPoint,
  PhenologyMilestone,
  ObservationPass,
  StressPoint,
  WaterDeficitPoint,
  FieldRecord,
  LayerInfo,
  SmsDispatchPayload,
  SmsDispatchResult,
} from '../types'
import { apiGet, apiPost, USE_MOCK, SMS_MODE, SMS_BRIDGE_URL, ENDPOINTS, demoDelay } from './client'
import {
  KPIS,
  CROP_SUMMARY,
  CLASSIFICATION_META,
  PHENOLOGY,
  PHENOLOGY_MILESTONES,
  OBSERVATION_PASSES,
  STRESS_SERIES,
  WATER_DEFICIT,
  MAP_LAYERS,
} from '../data/datasets'
import { FIELDS, FARMER_CONTACTS } from '../data/fields'

/* Every service falls back to bundled demo data when the backend is
   not connected (VITE_USE_MOCK=true) or a call fails. Demo data is
   kept strictly inside ../data - never mixed with real API calls.  */

export interface PhenologyBundle {
  series: PhenologyPoint[]
  milestones: PhenologyMilestone[]
  observations: ObservationPass[]
}

export interface ClassificationBundle {
  summary: CropClassSummary[]
  meta: ClassificationMeta
}

export interface MoistureBundle {
  series: StressPoint[]
}

export interface WaterDeficitBundle {
  series: WaterDeficitPoint[]
}

async function withMock<T>(mock: () => T, live: () => Promise<T>): Promise<T> {
  if (USE_MOCK) {
    await demoDelay()
    return mock()
  }
  try {
    return await live()
  } catch (err) {
    console.warn(`[ARKTECH] API unavailable, serving demo data:`, err)
    await demoDelay(300)
    return mock()
  }
}

export const getDashboard = (params: { location?: string; season?: string } = {}) =>
  withMock(
    () => KPIS,
    () => apiGet<DashboardKpis>(ENDPOINTS.dashboard, params),
  )

export const getCropClassification = (params: { season?: string } = {}) =>
  withMock(
    () => ({ summary: CROP_SUMMARY, meta: CLASSIFICATION_META }),
    () => apiGet<ClassificationBundle>(ENDPOINTS.cropClassification, params),
  )

export const getPhenology = (params: { crop?: string; season?: string } = {}) =>
  withMock(
    () => ({ series: PHENOLOGY, milestones: PHENOLOGY_MILESTONES, observations: OBSERVATION_PASSES }),
    () => apiGet<PhenologyBundle>(ENDPOINTS.phenology, params),
  )

export const getMoistureStress = (params: { stage?: string; season?: string } = {}) =>
  withMock(
    () => ({ series: STRESS_SERIES }),
    () => apiGet<MoistureBundle>(ENDPOINTS.moistureStress, params),
  )

export const getWaterDeficit = (params: { season?: string } = {}) =>
  withMock(
    () => ({ series: WATER_DEFICIT }),
    () => apiGet<WaterDeficitBundle>(ENDPOINTS.waterDeficit, params),
  )

export const getIrrigationAdvisory = (params: { crop?: string; advisory?: string } = {}) =>
  withMock(
    () => FIELDS,
    () => apiGet<FieldRecord[]>(ENDPOINTS.irrigationAdvisory, params),
  )

export const getSatelliteLayers = () =>
  withMock(
    () => MAP_LAYERS,
    () => apiGet<LayerInfo[]>(ENDPOINTS.satelliteLayers),
  )

export const getFields = (params: { location?: string } = {}) =>
  withMock(
    () => FIELDS,
    () => apiGet<FieldRecord[]>(ENDPOINTS.fields, params),
  )

/**
 * SMS dispatch.
 *  - VITE_SMS_MODE=twilio -> relays through the local Twilio bridge
 *    (server/sms-bridge.mjs), which calls the Twilio REST API and returns
 *    real per-message receipts (queued/sent/failed + Twilio SID).
 *  - otherwise -> simulated gateway (per-message latency + receipts) so the
 *    demo always works; when the FastAPI backend is live it relays to the
 *    production DLT-registered SMS route.
 */
export async function dispatchSmsAdvisories(payload: SmsDispatchPayload): Promise<SmsDispatchResult[]> {
  if (SMS_MODE === 'twilio') {
    try {
      return await apiPost<SmsDispatchResult[]>(
        `${SMS_BRIDGE_URL}${ENDPOINTS.smsDispatch}`,
        payload,
        20000,
      )
    } catch (err) {
      console.warn('[ARKTECH] Twilio bridge unavailable, falling back to simulated gateway:', err)
    }
  }
  if (!USE_MOCK) {
    try {
      return await apiPost<SmsDispatchResult[]>(ENDPOINTS.smsDispatch, payload)
    } catch (err) {
      console.warn('[ARKTECH] API unavailable, using simulated gateway:', err)
    }
  }
  await demoDelay()
  return simulateSmsDispatch(payload)
}

/** Deterministic-ish gateway simulation: ~92% delivered, ~5% queued, ~3% failed */
function simulateSmsDispatch(payload: SmsDispatchPayload): SmsDispatchResult[] {
  const provider = 'DLT-SMS GATEWAY (SIM)'
  return payload.fieldIds.map((fieldId, i) => {
    const r = Math.random()
    const status: SmsDispatchResult['status'] =
      r > 0.08 ? 'Delivered' : r > 0.03 ? 'Queued' : 'Failed'
    const phone = FARMER_CONTACTS[fieldId]?.phone ?? 'unknown'
    const segments = payload.messages[fieldId] ? Math.ceil(payload.messages[fieldId].length / 160) : 1
    return {
      fieldId,
      phone,
      status,
      messageId: `MSG${Date.now().toString().slice(-8)}${String(i).padStart(2, '0')}`,
      segments,
      provider,
    }
  })
}

export const Phenology = { PHENOLOGY, PHENOLOGY_MILESTONES, OBSERVATION_PASSES }
export const Stress = { STRESS_SERIES }
export const Water = { WATER_DEFICIT }
export const Classification = { CROP_SUMMARY, CLASSIFICATION_META }
