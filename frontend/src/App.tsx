import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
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
import { AppHeader, type ActiveSection } from './components/AppHeader';
import { ApoloniaVoiceDock } from './components/ApoloniaVoiceDock';
import { CatalogosSection } from './components/CatalogosSection';
import { ApoloniaVoiceProvider, useApoloniaVoice } from './context/ApoloniaVoiceContext';
import { matchPatientsByVoice } from './utils/systemVoiceParser';
import { GoogleCalendarSection } from './components/GoogleCalendarSection';
import { HomeDashboardSection } from './components/HomeDashboardSection';
import { LoginPage } from './components/LoginPage';
import { NewPatientModal } from './components/NewPatientModal';
import { PagosSection } from './components/PagosSection';
import { PatientDetailPanel } from './components/PatientDetailPanel';
import { PatientSearchBar } from './components/PatientSearchBar';
import { PublicBookingConfigSection } from './components/PublicBookingConfigSection';
import { PublicBookingPage } from './components/PublicBookingPage';
import { ReportesSection } from './components/ReportesSection';
import { StaffAndSecurityModal } from './components/StaffAndSecurityModal';
import { WhatsappSection } from './components/WhatsappSection';

type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'muluc_ehr_theme';

function ApoloniaNavigationBridge({
  allPatientsRef,
  visiblePatientsRef,
  searchRef,
  selectedIdRef,
  onGoHome,
  onSearchPatient,
  onOpenExpedienteSection,
  onCloseExpediente,
  onSelectPatient,
}: {
  allPatientsRef: React.MutableRefObject<PacienteResumen[]>;
  visiblePatientsRef: React.MutableRefObject<PacienteResumen[]>;
  searchRef: React.MutableRefObject<string>;
  selectedIdRef: React.MutableRefObject<string | null>;
  onGoHome: () => void;
  onSearchPatient: (query: string) => void;
  onOpenExpedienteSection: () => void;
  onCloseExpediente: () => void;
  onSelectPatient: (patientId: string, openConsultaAfter?: boolean, targetStep?: number) => void;
}) {
  const { registerNavigationBridge } = useApoloniaVoice();

  useEffect(() => {
    return registerNavigationBridge({
      getAllPatients: () =>
        allPatientsRef.current.length > 0 ? allPatientsRef.current : visiblePatientsRef.current,
      getVisiblePatients: () => visiblePatientsRef.current,
      getSearchQuery: () => searchRef.current,
      getSelectedPatientId: () => selectedIdRef.current,
      onGoHome,
      onSearchPatient,
      onOpenExpedienteSection,
      onCloseExpediente,
      onSelectPatient,
    });
  }, [
    registerNavigationBridge,
    allPatientsRef,
    visiblePatientsRef,
    searchRef,
    selectedIdRef,
    onGoHome,
    onSearchPatient,
    onOpenExpedienteSection,
    onCloseExpediente,
    onSelectPatient,
  ]);

  return null;
}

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
  const [entryView, setEntryView] = useState<'landing' | 'login'>(() =>
    window.location.pathname.toLowerCase().startsWith('/login') ? 'login' : 'landing'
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
  const [voiceOpenConsultaReq, setVoiceOpenConsultaReq] = useState<{
    patientId: string;
    step?: number;
    nonce: number;
  } | null>(null);
  const [isInConsultation, setIsInConsultation] = useState(false);
  const [voiceSearchNonce, setVoiceSearchNonce] = useState(0);
  const [voiceSelectNonce, setVoiceSelectNonce] = useState(0);

  const allPatientsRef = useRef<PacienteResumen[]>([]);
  const visiblePatientsRef = useRef<PacienteResumen[]>([]);
  const searchRef = useRef<string>('');
  const selectedIdRef = useRef<string | null>(null);
  const searchReqSeqRef = useRef(0);

  useEffect(() => {
    visiblePatientsRef.current = patients;
    if (!search.trim()) {
      allPatientsRef.current = patients;
    }
  }, [patients, search]);

  useEffect(() => {
    searchRef.current = search;
  }, [search]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    if (!selectedId) {
      setIsInConsultation(false);
    }
  }, [selectedId]);

  useEffect(() => {
    if (activeSection !== 'expedientes') {
      setIsInConsultation(false);
    }
  }, [activeSection]);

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
        visiblePatientsRef.current = patientsData;
        if (!query.trim()) {
          allPatientsRef.current = patientsData;
        }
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

  // Load full base data once on login (not on every search keystroke!)
  useEffect(() => {
    if (currentUser) {
      loadBaseData('');
    }
  }, [currentUser, loadBaseData]);

  // Lightweight patient-only search whenever search text changes
  useEffect(() => {
    if (!currentUser) return;
    const reqId = ++searchReqSeqRef.current;
    const trimmed = search.trim();
    if (!trimmed && allPatientsRef.current.length > 0) {
      setPatients(allPatientsRef.current);
      visiblePatientsRef.current = allPatientsRef.current;
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const list = await api.buscarPacientes(trimmed);
        if (searchReqSeqRef.current !== reqId) return;
        const finalList =
          list.length > 0 || !trimmed
            ? list
            : (matchPatientsByVoice(trimmed, allPatientsRef.current) as PacienteResumen[]);
        setPatients(finalList);
        visiblePatientsRef.current = finalList;
        if (!trimmed) {
          allPatientsRef.current = finalList;
        }
      } catch {
        // Keep local matches visible if transient network hiccup occurs
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [currentUser, search]);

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

  const handleSelectPatient = useCallback((patientId: string) => {
    selectedIdRef.current = patientId;
    setSelectedId(patientId);
    searchRef.current = '';
    setSearch('');
    setActiveSection('expedientes');
    setVoiceSelectNonce((n) => n + 1);
  }, []);

  const handleVoiceGoHome = useCallback(() => {
    searchRef.current = '';
    setSearch('');
    setVoiceSelectNonce((n) => n + 1);
    setActiveSection('inicio');
  }, []);

  const handleVoiceSearchPatient = useCallback((query: string) => {
    const clean = query.trim();
    searchRef.current = clean;
    setActiveSection('expedientes');
    setSearch(clean);
    if (clean && allPatientsRef.current.length > 0) {
      const localFiltered = matchPatientsByVoice(clean, allPatientsRef.current) as PacienteResumen[];
      if (localFiltered.length > 0) {
        setPatients(localFiltered);
        visiblePatientsRef.current = localFiltered;
      }
    }
    setVoiceSearchNonce((n) => n + 1);
    window.setTimeout(() => {
      const input = document.getElementById('expedientesPatientSearchInput') as HTMLInputElement | null;
      input?.focus();
    }, 80);
  }, []);

  const handleVoiceOpenExpedienteSection = useCallback(() => {
    setActiveSection('expedientes');
  }, []);

  const handleVoiceCloseExpediente = useCallback(() => {
    selectedIdRef.current = null;
    setSelectedId(null);
    setExpediente(null);
    setVoiceOpenConsultaReq(null);
    searchRef.current = '';
    setSearch('');
    if (allPatientsRef.current.length > 0) {
      setPatients(allPatientsRef.current);
      visiblePatientsRef.current = allPatientsRef.current;
    }
    setVoiceSelectNonce((n) => n + 1);
    setActiveSection('expedientes');
  }, []);

  const handleVoiceSelectPatient = useCallback(
    (patientId: string, openConsultaAfter = false, targetStep?: number) => {
      selectedIdRef.current = patientId;
      searchRef.current = '';
      setSelectedId(patientId);
      setSearch('');
      if (allPatientsRef.current.length > 0) {
        setPatients(allPatientsRef.current);
        visiblePatientsRef.current = allPatientsRef.current;
      }
      setVoiceSelectNonce((n) => n + 1);
      setActiveSection('expedientes');
      void loadExpediente(patientId);
      if (openConsultaAfter) {
        setVoiceOpenConsultaReq({ patientId, step: targetStep, nonce: Date.now() });
      } else {
        window.setTimeout(() => {
          document.getElementById('expedienteDetailContainer')?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 120);
      }
    },
    [loadExpediente]
  );

  function handleLoginSuccess(session: AuthSession) {
    setCurrentUser(session.user);
    setSelectedId(null);
    setActiveSection('inicio');
    if (window.location.pathname.toLowerCase().startsWith('/login')) {
      window.history.replaceState({}, '', '/');
    }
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
    setEntryView('landing');
    window.history.replaceState({}, '', '/');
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
    window.history.pushState({}, '', '/login');
    setEntryView('login');
    setIsPublicRoute(false);
  }, []);

  const goToClinicLanding = useCallback(() => {
    window.history.pushState({}, '', '/');
    setEntryView('landing');
    setIsPublicRoute(false);
  }, []);

  const handleEntryViewChange = useCallback((next: 'landing' | 'login') => {
    setEntryView(next);
    window.history.pushState({}, '', next === 'login' ? '/login' : '/');
  }, []);

  useEffect(() => {
    function onPopState() {
      const path = window.location.pathname.toLowerCase();
      if (path.startsWith('/agendar')) {
        setIsPublicRoute(true);
      } else {
        setIsPublicRoute(false);
        setEntryView(path.startsWith('/login') ? 'login' : 'landing');
      }
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (isPublicRoute) {
    return (
      <PublicBookingPage
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
        onGoToHome={goToClinicLanding}
        onGoToLogin={closePublicPortal}
      />
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian text-slate-300 circuit-bg">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/apolonia-logo.png"
            alt="Apolonia"
            className="w-24 h-24 rounded-2xl bg-white p-1.5 object-contain border border-cyanBrand/40 shadow-cyan-glow animate-pulse"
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
        initialView={entryView}
        onViewChange={handleEntryViewChange}
        onToggleLang={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
        onLoginSuccess={handleLoginSuccess}
        onOpenPublicBooking={openPublicPortal}
      />
    );
  }

  const canAccessPagos =
    currentUser.rol === 'administrador' ||
    currentUser.rol === 'asistente' ||
    currentUser.rol === 'recepcionista';

  return (
    <ApoloniaVoiceProvider lang={lang} enabled={Boolean(currentUser) && !isPublicRoute}>
    <ApoloniaNavigationBridge
      allPatientsRef={allPatientsRef}
      visiblePatientsRef={visiblePatientsRef}
      searchRef={searchRef}
      selectedIdRef={selectedIdRef}
      onGoHome={handleVoiceGoHome}
      onSearchPatient={handleVoiceSearchPatient}
      onOpenExpedienteSection={handleVoiceOpenExpedienteSection}
      onCloseExpediente={handleVoiceCloseExpediente}
      onSelectPatient={handleVoiceSelectPatient}
    />
    <div className="min-h-screen flex flex-col bg-obsidian text-white overflow-x-clip">
      {/* WCAG Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-cyanBrand focus:text-obsidian focus:font-bold focus:shadow-lg"
      >
        {t.skipLink}
      </a>

      {/* ==================== HEADER ==================== */}
      <AppHeader
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        currentUser={currentUser}
        lang={lang}
        theme={theme}
        loadingList={loadingList}
        onToggleLang={() => setLang((prev) => (prev === 'es' ? 'en' : 'es'))}
        onSetTheme={setTheme}
        onOpenSettings={() => setSecurityModalOpen(true)}
        onRefresh={handleRefreshAll}
        onLogout={handleLogout}
      />

      {/* ==================== MAIN CONTENT ==================== */}
      <main
        id="main-content"
        className={`flex-1 circuit-bg ${
          activeSection === 'expedientes' && isInConsultation ? 'py-3 sm:py-4' : 'py-5 sm:py-7'
        }`}
        aria-labelledby="clinic-heading"
      >
        <div
          className={`mx-auto ${
            activeSection === 'expedientes' && isInConsultation
              ? 'max-w-[1600px] px-3 sm:px-5 lg:px-6 space-y-3'
              : 'max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5'
          }`}
        >
          <h1 id="clinic-heading" className="sr-only">
            {t.clinicTitle}
          </h1>

          {apiError && (
            <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 text-sm flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {activeSection === 'pagos' && canAccessPagos ? (
            <PagosSection
              kpis={kpis}
              patients={patients}
              initialPatientId={selectedId}
              currentUser={currentUser}
              lang={lang}
              onPaymentRecorded={handleRefreshAll}
              onOpenPatientRecord={handleSelectPatient}
              onToast={showToast}
            />
          ) : activeSection === 'reportes' &&
            (currentUser.rol === 'administrador' ||
              currentUser.rol === 'odontologo' ||
              currentUser.rol === 'especialista') ? (
            <ReportesSection
              currentUser={currentUser}
              personal={personal}
              configClinica={configClinica}
              lang={lang}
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
              voiceSelectNonce={voiceSelectNonce}
            />
          ) : (
            /* ==================== EXPEDIENTES (Solo Search + 2 Secciones del Paciente) ==================== */
            <div className={isInConsultation ? 'space-y-3' : 'space-y-5'}>
              {!isInConsultation && (
                <>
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
                    voiceSearchNonce={voiceSearchNonce}
                    voiceSelectNonce={voiceSelectNonce}
                  />
                </>
              )}

              {/* Full-Width Selected Patient Clinical Workspace */}
              <div
                id="expedienteDetailContainer"
                className={`rounded-2xl sm:rounded-3xl bg-card border border-white/10 ${
                  isInConsultation ? 'p-3 sm:p-5 lg:p-6' : 'p-3.5 sm:p-6 lg:p-8'
                }`}
              >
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
                    voiceOpenConsultaReq={voiceOpenConsultaReq}
                    onConsultaModeChange={setIsInConsultation}
                    onRefresh={handleRefreshAll}
                    onGoToPagos={canAccessPagos ? () => setActiveSection('pagos') : undefined}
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
        clasificacionMedicamentos={clasificacionMedicamentos}
        medicamentos={medicamentos}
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
          className={`no-print fixed bottom-24 sm:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-sm z-[70] p-4 rounded-2xl bg-card border shadow-2xl text-white text-xs sm:text-sm flex items-start gap-3 ${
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

      {/* Global Apolonia Voice Agent Floating Bar & Command Help Drawer */}
      <ApoloniaVoiceDock />

      {/* ==================== FOOTER ==================== */}
      <footer className="bg-card/85 border-t border-white/10 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <img
              src="/apolonia-icon.png"
              alt="Apolonia"
              className="w-7 h-7 rounded-lg bg-white p-0.5 object-contain border border-white/15"
            />
            <p>{t.footerRights}</p>
          </div>
          <p>{lang === 'es' ? 'Apolonia • Sistema para Clínicas Dentales' : 'Apolonia • Dental Clinic Management System'}</p>
        </div>
      </footer>
    </div>
    </ApoloniaVoiceProvider>
  );
}
