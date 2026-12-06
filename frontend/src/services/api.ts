import type {
  AgendaPublicaConfig,
  AuditLog,
  AuthSession,
  CatalogoAntecedentePatologico,
  CatalogoAseguradora,
  CatalogoCie10,
  CatalogoClasificacionMedicamento,
  CatalogoConsultorio,
  CatalogoMedicamento,
  CatalogoPlantillaConsentimiento,
  CatalogoProcedimiento,
  CatalogoRecomendacionPostop,
  CatalogoTipoArchivo,
  CatalogoTratamiento,
  Cita,
  CitaPublicaConfirmada,
  ConfiguracionClinica,
  PlantillaRecetaConfig,
  AtencionReporte,
  DemografiaRiesgoReporte,
  EpidemiologiaReporte,
  FarmacoLegalReporte,
  FinanzasReporte,
  ReporteFiltros,
  TratamientosReporte,
  ConsentimientoInformado,
  CrearCitaResponse,
  DashboardKpis,
  DisponibilidadDia,
  ExpedienteCompleto,
  GoogleCalendarConfig,
  GoogleCalendarItem,
  GoogleSyncResult,
  Odontograma,
  OdontogramaHistorialItem,
  PacienteDetalle,
  PacienteResumen,
  Personal,
  PublicAgendaInfo,
  StaffUserAdmin,
  UserProfile,
  WhatsappConfig,
  WhatsappLog,
  WhatsappSendResult,
} from '../types/clinic';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const SESSION_KEY = 'muluc_ehr_auth_session';

let onSessionExpiredCallback: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null) {
  onSessionExpiredCallback = cb;
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  localStorage.removeItem(SESSION_KEY);
}

async function tryRefreshSession(): Promise<AuthSession | null> {
  const current = getStoredSession();
  if (!current?.refreshToken) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });
    if (!res.ok) {
      clearStoredSession();
      return null;
    }
    const nextSession = (await res.json()) as AuthSession;
    saveStoredSession(nextSession);
    return nextSession;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init?: RequestInit, allowRefresh = true): Promise<T> {
  const session = getStoredSession();
  const headers: Record<string, string> = {};
  if (!(init?.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (session?.accessToken) {
    headers['Authorization'] = `Bearer ${session.accessToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401 && allowRefresh && !path.startsWith('/auth/login')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return request<T>(path, init, false);
    }
    clearStoredSession();
    onSessionExpiredCallback?.();
  }

  if (!res.ok) {
    let message = `Error HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (err?.message) message = err.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Autenticación y Seguridad
  login: async (identificador: string, password: string) => {
    const session = await request<AuthSession>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ identificador, password }),
      },
      false
    );
    saveStoredSession(session);
    return session;
  },

  logout: async () => {
    const session = getStoredSession();
    try {
      await request<void>(
        '/auth/logout',
        {
          method: 'POST',
          body: JSON.stringify({ refreshToken: session?.refreshToken ?? null }),
        },
        false
      );
    } catch {
      // ignore network error on logout
    } finally {
      clearStoredSession();
    }
  },

  me: () => request<UserProfile>('/auth/me'),

  changePassword: (passwordActual: string, passwordNueva: string) =>
    request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ passwordActual, passwordNueva }),
    }),

  getStaffUsers: () => request<StaffUserAdmin[]>('/auth/usuarios'),

  createStaffUser: (payload: Record<string, unknown>) =>
    request<UserProfile>('/auth/usuarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateStaffUser: (usuarioId: string, payload: Record<string, unknown>) =>
    request<StaffUserAdmin>(`/auth/usuarios/${usuarioId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAuditoria: () => request<AuditLog[]>('/auth/auditoria'),

  // Clínica y Catálogos
  getKpis: () => request<DashboardKpis>('/dashboard/kpis'),
  getCitas: () => request<Cita[]>('/citas'),
  getPersonal: () => request<Personal[]>('/personal'),
  getConfiguracionClinica: () => request<ConfiguracionClinica>('/configuracion/clinica'),
  saveConfiguracionClinica: (payload: Record<string, unknown>) =>
    request<ConfiguracionClinica>('/configuracion/clinica', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getPlantillaRecetaConfig: () => request<PlantillaRecetaConfig>('/configuracion/plantilla-receta'),

  savePlantillaRecetaConfig: (payload: PlantillaRecetaConfig) =>
    request<PlantillaRecetaConfig>('/configuracion/plantilla-receta', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getCatalogoTratamientos: (incluirInactivos = false) =>
    request<CatalogoTratamiento[]>(`/catalogos/tratamientos?incluirInactivos=${incluirInactivos}`),
  crearTratamiento: (payload: Record<string, unknown>) =>
    request<CatalogoTratamiento>('/catalogos/tratamientos', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarTratamiento: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoTratamiento>(`/catalogos/tratamientos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cambiarEstadoTratamiento: (id: string, activo: boolean) =>
    request<void>(`/catalogos/tratamientos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }),

  getCatalogoConsultorios: (incluirInactivos = false) =>
    request<CatalogoConsultorio[]>(`/catalogos/consultorios?incluirInactivos=${incluirInactivos}`),
  crearConsultorio: (payload: Record<string, unknown>) =>
    request<CatalogoConsultorio>('/catalogos/consultorios', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarConsultorio: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoConsultorio>(`/catalogos/consultorios/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cambiarEstadoConsultorio: (id: string, activo: boolean) =>
    request<void>(`/catalogos/consultorios/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }),

  getCatalogoMedicamentos: (incluirInactivos = false, clasificacionId?: string) => {
    const params = new URLSearchParams({ incluirInactivos: String(incluirInactivos) });
    if (clasificacionId) params.set('clasificacionId', clasificacionId);
    return request<CatalogoMedicamento[]>(`/catalogos/medicamentos?${params.toString()}`);
  },
  crearMedicamento: (payload: Record<string, unknown>) =>
    request<CatalogoMedicamento>('/catalogos/medicamentos', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarMedicamento: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoMedicamento>(`/catalogos/medicamentos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cambiarEstadoMedicamento: (id: string, activo: boolean) =>
    request<void>(`/catalogos/medicamentos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }),

  getCatalogoTiposArchivo: (incluirInactivos = false) =>
    request<CatalogoTipoArchivo[]>(`/catalogos/tipos-archivo?incluirInactivos=${incluirInactivos}`),
  crearTipoArchivo: (payload: Record<string, unknown>) =>
    request<CatalogoTipoArchivo>('/catalogos/tipos-archivo', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarTipoArchivo: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoTipoArchivo>(`/catalogos/tipos-archivo/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cambiarEstadoTipoArchivo: (id: string, activo: boolean) =>
    request<void>(`/catalogos/tipos-archivo/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }),

  getCatalogoRecomendacionesPostop: (incluirInactivos = false) =>
    request<CatalogoRecomendacionPostop[]>(`/catalogos/recomendaciones-postop?incluirInactivos=${incluirInactivos}`),
  crearRecomendacionPostop: (payload: Record<string, unknown>) =>
    request<CatalogoRecomendacionPostop>('/catalogos/recomendaciones-postop', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarRecomendacionPostop: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoRecomendacionPostop>(`/catalogos/recomendaciones-postop/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoRecomendacionPostop: (id: string, activo: boolean) =>
    request<void>(`/catalogos/recomendaciones-postop/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoAseguradoras: (incluirInactivos = false) =>
    request<CatalogoAseguradora[]>(`/catalogos/aseguradoras?incluirInactivos=${incluirInactivos}`),
  crearAseguradora: (payload: Record<string, unknown>) =>
    request<CatalogoAseguradora>('/catalogos/aseguradoras', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarAseguradora: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoAseguradora>(`/catalogos/aseguradoras/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoAseguradora: (id: string, activo: boolean) =>
    request<void>(`/catalogos/aseguradoras/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoAntecedentesPatologicos: (incluirInactivos = false) =>
    request<CatalogoAntecedentePatologico[]>(
      `/catalogos/antecedentes-patologicos?incluirInactivos=${incluirInactivos}`
    ),
  crearAntecedentePatologico: (payload: Record<string, unknown>) =>
    request<CatalogoAntecedentePatologico>('/catalogos/antecedentes-patologicos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarAntecedentePatologico: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoAntecedentePatologico>(`/catalogos/antecedentes-patologicos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoAntecedentePatologico: (id: string, activo: boolean) =>
    request<void>(`/catalogos/antecedentes-patologicos/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoClasificacionMedicamentos: (incluirInactivos = false) =>
    request<CatalogoClasificacionMedicamento[]>(
      `/catalogos/clasificacion-medicamentos?incluirInactivos=${incluirInactivos}`
    ),
  crearClasificacionMedicamento: (payload: Record<string, unknown>) =>
    request<CatalogoClasificacionMedicamento>('/catalogos/clasificacion-medicamentos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarClasificacionMedicamento: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoClasificacionMedicamento>(`/catalogos/clasificacion-medicamentos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoClasificacionMedicamento: (id: string, activo: boolean) =>
    request<void>(`/catalogos/clasificacion-medicamentos/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoProcedimientos: (incluirInactivos = false) =>
    request<CatalogoProcedimiento[]>(`/catalogos/procedimientos?incluirInactivos=${incluirInactivos}`),
  crearProcedimiento: (payload: Record<string, unknown>) =>
    request<CatalogoProcedimiento>('/catalogos/procedimientos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarProcedimiento: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoProcedimiento>(`/catalogos/procedimientos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoProcedimiento: (id: string, activo: boolean) =>
    request<void>(`/catalogos/procedimientos/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoCie10: (incluirInactivos = false) =>
    request<CatalogoCie10[]>(`/catalogos/cie10?incluirInactivos=${incluirInactivos}`),
  crearCie10: (payload: Record<string, unknown>) =>
    request<CatalogoCie10>('/catalogos/cie10', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarCie10: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoCie10>(`/catalogos/cie10/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoCie10: (id: string, activo: boolean) =>
    request<void>(`/catalogos/cie10/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  getCatalogoPlantillasConsentimiento: (incluirInactivos = false) =>
    request<CatalogoPlantillaConsentimiento[]>(
      `/catalogos/consentimientos?incluirInactivos=${incluirInactivos}`
    ),
  crearPlantillaConsentimiento: (payload: Record<string, unknown>) =>
    request<CatalogoPlantillaConsentimiento>('/catalogos/consentimientos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  actualizarPlantillaConsentimiento: (id: string, payload: Record<string, unknown>) =>
    request<CatalogoPlantillaConsentimiento>(`/catalogos/consentimientos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  cambiarEstadoPlantillaConsentimiento: (id: string, activo: boolean) =>
    request<void>(`/catalogos/consentimientos/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),

  buscarPacientes: (q = '') =>
    request<PacienteResumen[]>(`/pacientes${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`),

  crearPaciente: (payload: Record<string, unknown>) =>
    request<PacienteDetalle>('/pacientes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  actualizarPaciente: (pacienteId: string, payload: Record<string, unknown>) =>
    request<PacienteDetalle>(`/pacientes/${pacienteId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getExpediente: (pacienteId: string) =>
    request<ExpedienteCompleto>(`/pacientes/${pacienteId}/expediente`),

  getOdontograma: (pacienteId: string) =>
    request<Odontograma>(`/pacientes/${pacienteId}/odontograma`),

  getOdontogramaHistorial: (pacienteId: string) =>
    request<OdontogramaHistorialItem[]>(`/pacientes/${pacienteId}/odontograma/historial`),

  guardarOdontograma: (pacienteId: string, payload: Record<string, unknown>) =>
    request<Odontograma>(`/pacientes/${pacienteId}/odontograma`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  actualizarHistorial: (pacienteId: string, payload: Record<string, unknown>) =>
    request(`/pacientes/${pacienteId}/historial`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  crearAlergia: (pacienteId: string, payload: Record<string, unknown>) =>
    request<{ id: string }>(`/pacientes/${pacienteId}/alergias`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  desactivarAlergia: (alergiaId: string) =>
    request<void>(`/alergias/${alergiaId}`, { method: 'DELETE' }),

  crearCita: (payload: Record<string, unknown>) =>
    request<CrearCitaResponse>('/citas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sincronizarCitaGoogle: (citaId: string) =>
    request<GoogleSyncResult>(`/citas/${citaId}/sincronizar-google`, {
      method: 'POST',
    }),

  enviarWhatsappCita: (citaId: string) =>
    request<WhatsappSendResult>(`/citas/${citaId}/enviar-whatsapp`, {
      method: 'POST',
    }),

  // Integración WhatsApp Cloud API (Solo Administrador)
  getWhatsappConfig: () => request<WhatsappConfig>('/integraciones/whatsapp/config'),

  saveWhatsappConfig: (payload: Record<string, unknown>) =>
    request<WhatsappConfig>('/integraciones/whatsapp/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  testWhatsapp: (telefonoDestino: string) =>
    request<WhatsappSendResult>('/integraciones/whatsapp/probar', {
      method: 'POST',
      body: JSON.stringify({ telefonoDestino }),
    }),

  runWhatsappSchedulerNow: () =>
    request<{ ejecutado: boolean; pendientesEncontradas?: number; enviados: number; errores: number; motivo?: string }>(
      '/integraciones/whatsapp/ejecutar-ahora',
      { method: 'POST' }
    ),

  getWhatsappLogs: () => request<WhatsappLog[]>('/integraciones/whatsapp/logs'),

  // Portal Público de Auto-Agendamiento (sin autenticación) y Configuración (Admin)
  getPublicAgendaInfo: () => request<PublicAgendaInfo>('/publico/agenda/info', undefined, false),

  getPublicDisponibilidad: (fecha: string, odontologoId?: string) =>
    request<DisponibilidadDia>(
      `/publico/agenda/disponibilidad?fecha=${encodeURIComponent(fecha)}${odontologoId ? `&odontologoId=${encodeURIComponent(odontologoId)}` : ''}`,
      undefined,
      false
    ),

  crearCitaPublica: (payload: Record<string, unknown>) =>
    request<CitaPublicaConfirmada>(
      '/publico/agenda/citas',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false
    ),

  getAgendaPublicaConfig: () => request<AgendaPublicaConfig>('/integraciones/agenda-publica/config'),

  saveAgendaPublicaConfig: (payload: Record<string, unknown>) =>
    request<AgendaPublicaConfig>('/integraciones/agenda-publica/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Integración Google Calendar (Solo Administrador)
  getGoogleCalendarConfig: () => request<GoogleCalendarConfig>('/integraciones/google-calendar/config'),

  saveGoogleCalendarConfig: (payload: Record<string, unknown>) =>
    request<GoogleCalendarConfig>('/integraciones/google-calendar/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getGoogleCalendarOAuthUrl: () =>
    request<{ authUrl: string }>('/integraciones/google-calendar/oauth-url', {
      method: 'POST',
    }),

  getGoogleCalendars: () => request<GoogleCalendarItem[]>('/integraciones/google-calendar/calendarios'),

  testGoogleCalendar: () =>
    request<{ ok: boolean; googleEmail: string; calendarId: string; calendarSummary: string }>(
      '/integraciones/google-calendar/probar',
      { method: 'POST' }
    ),

  disconnectGoogleCalendar: () =>
    request<void>('/integraciones/google-calendar/desconectar', { method: 'DELETE' }),

  actualizarEstadoCita: (citaId: string, estado: string, motivoCancelacion?: string) =>
    request<void>(`/citas/${citaId}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, motivoCancelacion }),
    }),

  crearConsulta: (pacienteId: string, payload: Record<string, unknown>) =>
    request<{ id: string }>(`/pacientes/${pacienteId}/consultas`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  actualizarConsulta: (consultaId: string, payload: Record<string, unknown>) =>
    request<void>(`/consultas/${consultaId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  crearPlan: (pacienteId: string, payload: Record<string, unknown>) =>
    request<{ id: string }>(`/pacientes/${pacienteId}/planes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  actualizarEstadoItemPlan: (itemId: string, estado: string) =>
    request<void>(`/plan-items/${itemId}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),

  registrarPago: (payload: Record<string, unknown>) =>
    request<{ id: string }>('/pagos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  crearReceta: (pacienteId: string, payload: Record<string, unknown>) =>
    request<{ id: string; folio?: string }>(`/pacientes/${pacienteId}/recetas`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  crearConsentimiento: (pacienteId: string, payload: Record<string, unknown>) =>
    request<ConsentimientoInformado>(`/pacientes/${pacienteId}/consentimientos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  actualizarEstadoConsentimiento: (consentimientoId: string, estado: string) =>
    request<void>(`/consentimientos/${consentimientoId}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),

  fetchPdfBlob: async (path: string): Promise<Blob> => {
    const session = getStoredSession();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    });
    if (!res.ok) {
      let msg = `Error al generar PDF (HTTP ${res.status})`;
      try {
        const err = (await res.json()) as { message?: string };
        if (err.message) msg = err.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return res.blob();
  },

  descargarPdf: async (path: string, filename: string) => {
    const sep = path.includes('?') ? '&' : '?';
    const blob = await api.fetchPdfBlob(`${path}${sep}download=true`);
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  },

  abrirPdfParaImprimir: async (path: string, preOpenedWindow?: Window | null) => {
    const blob = await api.fetchPdfBlob(path);
    const blobUrl = URL.createObjectURL(blob);
    if (preOpenedWindow && !preOpenedWindow.closed) {
      preOpenedWindow.location.href = blobUrl;
    } else {
      const win = window.open(blobUrl, '_blank');
      if (!win) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.target = '_blank';
        link.rel = 'noreferrer';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 120_000);
  },

  previewPlantillaRecetaPdf: async (
    payload: PlantillaRecetaConfig,
    preOpenedWindow?: Window | null
  ) => {
    const session = getStoredSession();
    const res = await fetch(`${API_BASE}/pdf/recetas/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `Error al generar vista previa PDF (HTTP ${res.status})`;
      try {
        const err = (await res.json()) as { message?: string };
        if (err.message) msg = err.message;
      } catch {
        // ignore
      }
      if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
      throw new Error(msg);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    if (preOpenedWindow && !preOpenedWindow.closed) {
      preOpenedWindow.location.href = blobUrl;
    } else {
      const win = window.open(blobUrl, '_blank');
      if (!win) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.target = '_blank';
        link.rel = 'noreferrer';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 120_000);
  },

  descargarConsentimientoPdf: (id: string, folio: string) =>
    api.descargarPdf(`/pdf/consentimientos/${id}`, `Consentimiento_${folio}.pdf`),
  imprimirConsentimientoPdf: (id: string) =>
    api.abrirPdfParaImprimir(`/pdf/consentimientos/${id}`),

  descargarRecetaPdf: (id: string, folio: string) =>
    api.descargarPdf(`/pdf/recetas/${id}`, `Receta_${folio}.pdf`),
  imprimirRecetaPdf: (id: string, preOpenedWindow?: Window | null) =>
    api.abrirPdfParaImprimir(`/pdf/recetas/${id}`, preOpenedWindow),

  descargarResumenPdf: (pacienteId: string, expedienteNum: string, consultaId?: string) => {
    const qs = consultaId ? `?consultaId=${encodeURIComponent(consultaId)}` : '';
    const prefix = consultaId ? 'Resumen_Consulta' : 'Resumen_Clinico';
    return api.descargarPdf(`/pdf/pacientes/${pacienteId}/resumen${qs}`, `${prefix}_${expedienteNum}.pdf`);
  },
  imprimirResumenPdf: (pacienteId: string, consultaId?: string) => {
    const qs = consultaId ? `?consultaId=${encodeURIComponent(consultaId)}` : '';
    return api.abrirPdfParaImprimir(`/pdf/pacientes/${pacienteId}/resumen${qs}`);
  },

  subirArchivo: (pacienteId: string, formData: FormData) =>
    request<{ id: string }>(`/pacientes/${pacienteId}/archivos`, {
      method: 'POST',
      body: formData,
    }),

  obtenerBlobUrlArchivo: async (archivoId: string): Promise<string> => {
    const session = getStoredSession();
    const res = await fetch(`${API_BASE}/archivos/${archivoId}/descargar`, {
      headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    });
    if (!res.ok) {
      throw new Error(`No se pudo cargar la vista previa (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  descargarArchivo: async (archivoId: string, nombreOriginal: string) => {
    const session = getStoredSession();
    const res = await fetch(`${API_BASE}/archivos/${archivoId}/descargar`, {
      headers: session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
    });
    if (!res.ok) {
      throw new Error(`No se pudo descargar el archivo (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.download = nombreOriginal;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  },

  // Reportes y Estadísticas
  getReporteAtencion: (filtros: ReporteFiltros) =>
    request<AtencionReporte>(`/reportes/atencion${buildQuery(filtros)}`),
  getReporteEpidemiologia: (filtros: ReporteFiltros) =>
    request<EpidemiologiaReporte>(`/reportes/epidemiologia${buildQuery(filtros)}`),
  getReporteDemografiaRiesgo: (filtros: ReporteFiltros) =>
    request<DemografiaRiesgoReporte>(`/reportes/demografia-riesgo${buildQuery(filtros)}`),
  getReporteFinanzas: (filtros: ReporteFiltros) =>
    request<FinanzasReporte>(`/reportes/finanzas${buildQuery(filtros)}`),
  getReporteTratamientos: (filtros: ReporteFiltros) =>
    request<TratamientosReporte>(`/reportes/tratamientos${buildQuery(filtros)}`),
  getReporteFarmacoLegal: (filtros: ReporteFiltros) =>
    request<FarmacoLegalReporte>(`/reportes/farmaco-legal${buildQuery(filtros)}`),
};

function buildQuery(filtros: ReporteFiltros): string {
  const params = new URLSearchParams();
  if (filtros.desde) params.set('desde', filtros.desde);
  if (filtros.hasta) params.set('hasta', filtros.hasta);
  if (filtros.odontologoId) params.set('odontologoId', filtros.odontologoId);
  if (filtros.sexo && filtros.sexo !== 'todos') params.set('sexo', filtros.sexo);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
