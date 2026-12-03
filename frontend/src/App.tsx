import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Database,
  Globe,
  Home,
  LogOut,
  MessageCircle,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import {
  api,
  clearStoredSession,
  getStoredSession,
  setOnSessionExpired,
} from './services/api';
import { translations, type Lang } from './i18n/translations';
import type {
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
  ConfiguracionClinica,
  DashboardKpis,
  ExpedienteCompleto,
  PacienteResumen,
  Personal,
  UserProfile,
} from './types/clinic';
import { CatalogosSection } from './components/CatalogosSection';
import { GoogleCalendarSection } from './components/GoogleCalendarSection';
import { HomeDashboardSection } from './components/HomeDashboardSection';
import { LoginPage } from './components/LoginPage';
import { NewPatientModal } from './components/NewPatientModal';
import { PagosSection } from './components/PagosSection';
import { PatientDetailPanel } from './components/PatientDetailPanel';
import { PatientSearchBar } from './components/PatientSearchBar';
import { PublicBookingConfigSection } from './components/PublicBookingConfigSection';
import { PublicBookingPage } from './components/PublicBookingPage';
import { StaffAndSecurityModal } from './components/StaffAndSecurityModal';
import { WhatsappSection } from './components/WhatsappSection';

type ActiveSection = 'inicio' | 'expedientes' | 'pagos' | 'catalogos' | 'google_calendar' | 'whatsapp' | 'portal_citas';
type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'muluc_ehr_theme';

export default function App() {
  const [lang, setLang] = useState<Lang>('es');
  const t = translations[lang];

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const [isPublicRoute, setIsPublicRoute] = useState<boolean>(() =>
    window.location.pathname.toLowerCase().startsWith('/agendar')
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => getStoredSession()?.user ?? null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(() => Boolean(getStoredSession()?.accessToken));

  const [activeSection, setActiveSection] = useState<ActiveSection>('inicio');
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [personal, setPersonal] = useState<Personal[]>([]);
  const [catalogo, setCatalogo] = useState<CatalogoTratamiento[]>([]);
  const [consultorios, setConsultorios] = useState<CatalogoConsultorio[]>([]);
  const [medicamentos, setMedicamentos] = useState<CatalogoMedicamento[]>([]);
  const [tiposArchivo, setTiposArchivo] = useState<CatalogoTipoArchivo[]>([]);
  const [recomendacionesPostop, setRecomendacionesPostop] = useState<CatalogoRecomendacionPostop[]>([]);
  const [aseguradoras, setAseguradoras] = useState<CatalogoAseguradora[]>([]);
  const [antecedentesPatologicos, setAntecedentesPatologicos] = useState<CatalogoAntecedentePatologico[]>([]);
  const [clasificacionMedicamentos, setClasificacionMedicamentos] = useState<CatalogoClasificacionMedicamento[]>([]);
  const [procedimientos, setProcedimientos] = useState<CatalogoProcedimiento[]>([]);
  const [cie10, setCie10] = useState<CatalogoCie10[]>([]);
  const [plantillasConsentimiento, setPlantillasConsentimiento] = useState<CatalogoPlantillaConsentimiento[]>([]);
  const [configClinica, setConfigClinica] = useState<ConfiguracionClinica | null>(null);
  const [patients, setPatients] = useState<PacienteResumen[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expediente, setExpediente] = useState<ExpedienteCompleto | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4500);
  }, []);

  // Registrar handler global cuando expire la sesión JWT
  useEffect(() => {
    setOnSessionExpired(() => {
      setCurrentUser(null);
      setExpediente(null);
      setPatients([]);
      setCitas([]);
      setSelectedId(null);
      showToast(
        lang === 'es' ? 'Tu sesión expiró. Vuelve a iniciar sesión.' : 'Session expired. Please sign in again.',
        true
      );
    });
    return () => setOnSessionExpired(null);
  }, [lang, showToast]);

  // Detectar retorno de OAuth2 de Google Calendar (?gcal=connected|error)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gcalStatus = params.get('gcal');
    const gcalMsg = params.get('msg');
    if (gcalStatus) {
      if (gcalStatus === 'connected') {
        setActiveSection('google_calendar');
        showToast(
          lang === 'es'
            ? `Google Calendar conectado correctamente (${gcalMsg || 'cuenta autorizada'}).`
            : `Google Calendar connected (${gcalMsg || 'authorized'}).`
        );
      } else {
        setActiveSection('google_calendar');
        showToast(gcalMsg || 'No se pudo conectar Google Calendar.', true);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [lang, showToast]);

  // Validar sesión existente al abrir la app
  useEffect(() => {
    const existing = getStoredSession();
    if (!existing?.accessToken) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((profile) => setCurrentUser(profile))
      .catch(() => {
        clearStoredSession();
        setCurrentUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadBaseData = useCallback(
    async (query = '') => {
      if (!currentUser) return;
      setLoadingList(true);
      setApiError(null);
      try {
        const [
          kpiData,
          citasData,
          personalData,
          catalogoData,
          consultoriosData,
          medicamentosData,
          tiposArchivoData,
          recomendacionesPostopData,
          aseguradorasData,
          antecedentesPatologicosData,
          clasificacionMedicamentosData,
          procedimientosData,
          cie10Data,
          plantillasConsentimientoData,
          configClinicaData,
          patientsData,
        ] = await Promise.all([
          api.getKpis(),
          api.getCitas(),
          api.getPersonal(),
          api.getCatalogoTratamientos(false),
          api.getCatalogoConsultorios(false),
          api.getCatalogoMedicamentos(false),
          api.getCatalogoTiposArchivo(false),
          api.getCatalogoRecomendacionesPostop(false),
          api.getCatalogoAseguradoras(false),
          api.getCatalogoAntecedentesPatologicos(false),
          api.getCatalogoClasificacionMedicamentos(false),
          api.getCatalogoProcedimientos(false),
          api.getCatalogoCie10(false).catch(() => []),
          api.getCatalogoPlantillasConsentimiento(false).catch(() => []),
          api.getConfiguracionClinica().catch(() => null),
          api.buscarPacientes(query),
        ]);
        setKpis(kpiData);
        setCitas(citasData);
        setPersonal(personalData);
        setCatalogo(catalogoData);
        setConsultorios(consultoriosData);
        setMedicamentos(medicamentosData);
        setTiposArchivo(tiposArchivoData);
        setRecomendacionesPostop(recomendacionesPostopData);
        setAseguradoras(aseguradorasData);
        setAntecedentesPatologicos(antecedentesPatologicosData);
        setClasificacionMedicamentos(clasificacionMedicamentosData);
        setProcedimientos(procedimientosData);
        setCie10(cie10Data);
        setPlantillasConsentimiento(plantillasConsentimientoData);
        setConfigClinica(configClinicaData);
        setPatients(patientsData);
      } catch (err) {
        const detail =
          err instanceof Error && err.message && err.message !== 'Failed to fetch' ? ` (${err.message})` : '';
        setApiError(`${translations[lang].connectionError}${detail}`);
      } finally {
        setLoadingList(false);
      }
    },
    [currentUser, lang]
  );

  const loadExpediente = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      setLoadingDetail(true);
      try {
        const data = await api.getExpediente(id);
        setExpediente(data);
      } catch (err) {
        showToast((err as Error).message, true);
      } finally {
        setLoadingDetail(false);
      }
    },
    [currentUser, showToast]
  );

  useEffect(() => {
    if (currentUser) {
      loadBaseData(search);
    }
  }, [currentUser, loadBaseData, search]);

  useEffect(() => {
    if (currentUser && selectedId) {
      loadExpediente(selectedId);
    } else {
      setExpediente(null);
    }
  }, [currentUser, selectedId, loadExpediente]);

  async function handleRefreshAll() {
    await loadBaseData(search);
    api
      .me()
      .then((profile) => setCurrentUser(profile))
      .catch(() => {});
    if (selectedId) {
      await loadExpediente(selectedId);
    }
  }

  function handleSelectPatient(patientId: string) {
    setSelectedId(patientId);
    setSearch('');
    setActiveSection('expedientes');
  }

  function handleLoginSuccess(session: AuthSession) {
    setCurrentUser(session.user);
    setSelectedId(null);
    setActiveSection('inicio');
    showToast(
      lang === 'es'
        ? `Bienvenido(a), ${session.user.nombre} ${session.user.apellidos}.`
        : `Welcome, ${session.user.nombre} ${session.user.apellidos}.`
    );
  }

  async function handleLogout() {
    await api.logout();
    setCurrentUser(null);
    setExpediente(null);
    setSelectedId(null);
    setPatients([]);
    setCitas([]);
    setKpis(null);
    setActiveSection('inicio');
    showToast(lang === 'es' ? 'Sesión cerrada de forma segura.' : 'Signed out securely.');
  }

  async function handleCreatePatient(payload: Record<string, unknown>) {
    try {
      const created = await api.crearPaciente(payload);
      await loadBaseData('');
      setSearch('');
      setSelectedId(created.id);
      setActiveSection('expedientes');
      showToast(
        lang === 'es'
          ? `Paciente ${created.nombre} ${created.apellidos} (${created.numeroExpediente}) registrado correctamente.`
          : `Patient ${created.nombre} ${created.apellidos} (${created.numeroExpediente}) registered.`
      );
    } catch (err) {
      showToast((err as Error).message, true);
      throw err;
    }
  }

  const openPublicPortal = useCallback(() => {
    window.history.pushState({}, '', '/agendar');
    setIsPublicRoute(true);
  }, []);

  const closePublicPortal = useCallback(() => {
    window.history.pushState({}, '', '/');
    setIsPublicRoute(false);
  }, []);

  if (isPublicRoute) {
    return (
      <PublicBookingPage
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
        onGoToLogin={closePublicPortal}
      />
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian text-slate-300 circuit-bg">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/muluc-logo.jpg"
            alt="Muluc Tech"
            className="w-16 h-16 rounded-2xl border border-cyanBrand/40 shadow-cyan-glow animate-pulse"
          />
          <p className="text-sm font-medium">{lang === 'es' ? 'Verificando sesión segura...' : 'Checking session...'}</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
        onLoginSuccess={handleLoginSuccess}
        onOpenPublicBooking={openPublicPortal}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-obsidian text-white">
      {/* WCAG Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-cyanBrand focus:text-obsidian focus:font-bold focus:shadow-lg"
      >
        {t.skipLink}
      </a>

      {/* ==================== HEADER ==================== */}
      <header className="sticky top-0 z-40 bg-obsidian/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-3">
            {/* Official Muluc Tech Logo (click returns to Home) */}
            <button
              type="button"
              onClick={() => setActiveSection('inicio')}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <img
                src="/muluc-logo.jpg"
                alt="Muluc Tech Logo Oficial"
                className="w-12 h-12 rounded-xl object-cover border border-cyanBrand/40 shadow-cyan-glow shrink-0"
              />
              <div className="flex flex-col leading-none">
                <div className="flex items-center gap-2">
                  <span className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-white">
                    Muluc
                  </span>
                  <span className="hidden xl:inline-block px-2 py-0.5 rounded-full bg-cyanBrand/15 text-cyanBrand text-[10px] font-bold uppercase tracking-wider">
                    {t.liveBadge}
                  </span>
                </div>
                <span className="font-display font-bold text-[11px] tracking-[0.32em] text-cyanBrand uppercase mt-0.5">
                  CLINIC EHR
                </span>
              </div>
            </button>

            {/* Navigation Pills */}
            <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-card border border-white/10">
              <button
                type="button"
                onClick={() => setActiveSection('inicio')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeSection === 'inicio'
                    ? 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Inicio' : 'Home'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('expedientes')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeSection === 'expedientes'
                    ? 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Expedientes' : 'Patients'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('pagos')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeSection === 'pagos'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Pagos' : 'Payments'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('catalogos')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeSection === 'catalogos'
                    ? 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>{lang === 'es' ? 'Catálogos' : 'Catalogs'}</span>
              </button>
              {currentUser.rol === 'administrador' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveSection('google_calendar')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeSection === 'google_calendar'
                        ? 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Google Calendar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('whatsapp')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeSection === 'whatsapp'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection('portal_citas')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeSection === 'portal_citas'
                        ? 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Portal Citas</span>
                  </button>
                </>
              )}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              <div className="hidden xl:flex flex-col items-end mr-1">
                <span className="text-xs font-bold text-white">
                  {currentUser.nombre} {currentUser.apellidos}
                </span>
                <span className="text-[11px] text-cyanBrand">
                  {currentUser.especialidad || currentUser.rol}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                title={lang === 'es' ? 'Seguridad y personal' : 'Security & staff'}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold text-slate-200 hover:text-cyanBrand transition-all cursor-pointer"
              >
                <Shield className="w-4 h-4 text-cyanBrand" />
                <span className="hidden sm:inline">
                  {currentUser.rol === 'administrador'
                    ? lang === 'es'
                      ? 'Configuración'
                      : 'Settings'
                    : lang === 'es'
                      ? 'Configuración'
                      : 'Settings'}
                </span>
              </button>

              {/* Theme Color Swatch Buttons: Negro (Dark) & Blanco (Light) */}
              <div
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-card border border-white/15"
                role="group"
                aria-label={lang === 'es' ? 'Cambiar tema de color' : 'Switch color theme'}
              >
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  title={lang === 'es' ? 'Tema oscuro (Negro)' : 'Dark theme (Black)'}
                  aria-label={lang === 'es' ? 'Tema oscuro (Negro)' : 'Dark theme (Black)'}
                  aria-pressed={theme === 'dark'}
                  className={`w-5 h-5 rounded-full bg-[#090D16] border transition-all cursor-pointer ${
                    theme === 'dark'
                      ? 'border-cyanBrand ring-2 ring-cyanBrand/60 scale-110'
                      : 'border-slate-500 hover:border-cyanBrand'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  title={lang === 'es' ? 'Tema claro (Blanco)' : 'Light theme (White)'}
                  aria-label={lang === 'es' ? 'Tema claro (Blanco)' : 'Light theme (White)'}
                  aria-pressed={theme === 'light'}
                  className={`w-5 h-5 rounded-full bg-white border transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'border-cyanBrand ring-2 ring-cyanBrand/60 scale-110'
                      : 'border-slate-300 hover:border-cyanBrand'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-xs font-semibold tracking-wider transition-all cursor-pointer"
                aria-label="Cambiar idioma / Switch language"
              >
                <Globe className="w-4 h-4 text-cyanBrand" />
                <span className={lang === 'es' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>ES</span>
                <span className="text-slate-500">|</span>
                <span className={lang === 'en' ? 'text-cyanBrand font-bold' : 'text-slate-300'}>EN</span>
              </button>

              <button
                type="button"
                onClick={handleRefreshAll}
                title={lang === 'es' ? 'Sincronizar datos' : 'Refresh data'}
                aria-label={lang === 'es' ? 'Sincronizar datos' : 'Refresh data'}
                className="p-2.5 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-slate-300 hover:text-cyanBrand transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title={lang === 'es' ? 'Cerrar sesión' : 'Sign out'}
                aria-label={lang === 'es' ? 'Cerrar sesión' : 'Sign out'}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/30 text-rose-200 text-xs font-bold transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">{lang === 'es' ? 'Salir' : 'Logout'}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ==================== MAIN CONTENT ==================== */}
      <main id="main-content" className="flex-1 py-5 sm:py-7 circuit-bg" aria-labelledby="clinic-heading">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <h1 id="clinic-heading" className="sr-only">
            {t.clinicTitle}
          </h1>

          {/* Mobile Section Switcher */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveSection('inicio')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                activeSection === 'inicio'
                  ? 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                  : 'bg-card text-slate-300 border-white/10'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Inicio' : 'Home'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('expedientes')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                activeSection === 'expedientes'
                  ? 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                  : 'bg-card text-slate-300 border-white/10'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Expedientes' : 'Patients'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('pagos')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                activeSection === 'pagos'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                  : 'bg-card text-slate-300 border-white/10'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Pagos' : 'Payments'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('catalogos')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                activeSection === 'catalogos'
                  ? 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                  : 'bg-card text-slate-300 border-white/10'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{lang === 'es' ? 'Catálogos' : 'Catalogs'}</span>
            </button>
            {currentUser.rol === 'administrador' && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveSection('google_calendar')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                    activeSection === 'google_calendar'
                      ? 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                      : 'bg-card text-slate-300 border-white/10'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('whatsapp')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shrink-0 cursor-pointer ${
                    activeSection === 'whatsapp'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : 'bg-card text-slate-300 border-white/10'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              </>
            )}
          </div>

          {apiError && (
            <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-sm flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {activeSection === 'pagos' ? (
            <PagosSection
              patients={patients}
              initialPatientId={selectedId}
              currentUser={currentUser}
              lang={lang}
              onPaymentRecorded={handleRefreshAll}
              onOpenPatientRecord={handleSelectPatient}
              onToast={showToast}
            />
          ) : activeSection === 'catalogos' ? (
            <CatalogosSection
              currentUser={currentUser}
              lang={lang}
              onCatalogsChanged={handleRefreshAll}
              onToast={showToast}
            />
          ) : activeSection === 'google_calendar' && currentUser.rol === 'administrador' ? (
            <GoogleCalendarSection lang={lang} onToast={showToast} />
          ) : activeSection === 'whatsapp' && currentUser.rol === 'administrador' ? (
            <WhatsappSection lang={lang} onToast={showToast} />
          ) : activeSection === 'portal_citas' && currentUser.rol === 'administrador' ? (
            <PublicBookingConfigSection consultorios={consultorios} lang={lang} onToast={showToast} />
          ) : activeSection === 'inicio' ? (
            <HomeDashboardSection
              kpis={kpis}
              citas={citas}
              personal={personal}
              patients={patients}
              search={search}
              onSearchChange={setSearch}
              selectedPatientId={selectedId}
              loadingList={loadingList}
              lang={lang}
              onSelectPatient={handleSelectPatient}
              onOpenNewPatient={() => setModalOpen(true)}
              onRefresh={handleRefreshAll}
              onToast={showToast}
            />
          ) : (
            /* ==================== EXPEDIENTES (Solo Search + 2 Secciones del Paciente) ==================== */
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSection('inicio')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cyanBrand hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{lang === 'es' ? 'Volver a Inicio / Agenda del día' : 'Back to Home / Daily Schedule'}</span>
                </button>
              </div>

              <PatientSearchBar
                patients={patients}
                search={search}
                onSearchChange={setSearch}
                selectedId={selectedId}
                loadingList={loadingList}
                lang={lang}
                onSelectPatient={handleSelectPatient}
                onOpenNewPatient={() => setModalOpen(true)}
                inputId="expedientesPatientSearchInput"
              />

              {/* Full-Width Selected Patient Clinical Workspace */}
              <div className="p-6 sm:p-8 rounded-3xl bg-card border border-white/10">
                {loadingDetail && !expediente ? (
                  <p className="text-sm text-slate-400 py-12 text-center">
                    {lang === 'es' ? 'Cargando expediente clínico...' : 'Loading clinical record...'}
                  </p>
                ) : expediente ? (
                  <PatientDetailPanel
                    expediente={expediente}
                    personal={personal}
                    catalogo={catalogo}
                    consultorios={consultorios}
                    medicamentos={medicamentos}
                    tiposArchivo={tiposArchivo}
                    recomendacionesPostop={recomendacionesPostop}
                    aseguradoras={aseguradoras}
                    antecedentesPatologicos={antecedentesPatologicos}
                    clasificacionMedicamentos={clasificacionMedicamentos}
                    procedimientos={procedimientos}
                    cie10={cie10}
                    plantillasConsentimiento={plantillasConsentimiento}
                    configClinica={configClinica}
                    currentUser={currentUser}
                    lang={lang}
                    onRefresh={handleRefreshAll}
                    onGoToPagos={() => setActiveSection('pagos')}
                    onToast={showToast}
                  />
                ) : (
                  <div className="py-14 text-center space-y-3">
                    <Users className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      {lang === 'es'
                        ? 'Selecciona un paciente para abrir su expediente'
                        : 'Select a patient to open their clinical record'}
                    </p>
                    <p className="text-xs text-slate-400">
                      {lang === 'es'
                        ? 'Usa el buscador de arriba o haz clic en cualquier cita desde la página de Inicio.'
                        : 'Use the search bar above or click any appointment from the Home dashboard.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <NewPatientModal
        open={modalOpen}
        aseguradoras={aseguradoras}
        antecedentesPatologicos={antecedentesPatologicos}
        lang={lang}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreatePatient}
      />

      <StaffAndSecurityModal
        open={securityModalOpen}
        user={currentUser}
        lang={lang}
        onClose={() => setSecurityModalOpen(false)}
        onUserCreated={handleRefreshAll}
        onToast={showToast}
      />

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 left-5 sm:left-auto sm:max-w-sm z-[70] p-4 rounded-2xl bg-card border shadow-2xl text-white text-xs sm:text-sm flex items-start gap-3 ${
            toast.isError ? 'border-rose-400/60' : 'border-cyanBrand/50'
          }`}
        >
          {toast.isError ? (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-cyanBrand shrink-0 mt-0.5" />
          )}
          <p className="text-slate-100 leading-snug">{toast.msg}</p>
        </div>
      )}

      {/* ==================== FOOTER ==================== */}
      <footer className="bg-card/85 border-t border-white/10 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <img
              src="/muluc-logo.jpg"
              alt="Muluc Tech"
              className="w-7 h-7 rounded-lg object-cover border border-white/15"
            />
            <p>{t.footerRights}</p>
          </div>
          <p>www.muluctech.com • quote@muluctech.com • Facebook &amp; Instagram: @muluctech</p>
        </div>
      </footer>
    </div>
  );
}
