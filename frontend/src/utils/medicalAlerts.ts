export interface DerivedMedicalAlerts {
  hasCancer: boolean;
  hasDiabetes: boolean;
  hasHipertension: boolean;
  hasOtro: boolean;
  hasAny: boolean;
  alertaMedicaTexto: string;
}

function normalizeAlertText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function deriveMedicalAlertsFromPathological(raw: string): DerivedMedicalAlerts {
  const entries = (raw || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  let hasCancer = false;
  let hasDiabetes = false;
  let hasHipertension = false;
  let hasOtro = false;

  for (const entry of entries) {
    const norm = normalizeAlertText(entry);
    const isCancer = /\bcancer\b|\boncolog/.test(norm);
    const isDiabetes = /\bdiabet/.test(norm);
    const isHip = /\bhipertens|\bpresion alta\b/.test(norm);

    if (isCancer) hasCancer = true;
    if (isDiabetes) hasDiabetes = true;
    if (isHip) hasHipertension = true;
    if (!isCancer && !isDiabetes && !isHip) hasOtro = true;
  }

  return {
    hasCancer,
    hasDiabetes,
    hasHipertension,
    hasOtro,
    hasAny: hasCancer || hasDiabetes || hasHipertension || hasOtro,
    alertaMedicaTexto: entries.join(', '),
  };
}
