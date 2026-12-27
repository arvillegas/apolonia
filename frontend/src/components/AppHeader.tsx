import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Database,
  Globe,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Mic,
  MicOff,
  Moon,
  Plug,
  RefreshCw,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useApoloniaVoice } from '../context/ApoloniaVoiceContext';
import type { Lang } from '../i18n/translations';
import type { UserProfile } from '../types/clinic';

export type ActiveSection =
  | 'inicio'
  | 'expedientes'
  | 'pagos'
  | 'reportes'
  | 'catalogos'
  | 'google_calendar'
  | 'whatsapp'
  | 'portal_citas';

type ThemeMode = 'dark' | 'light';

interface Props {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  currentUser: UserProfile;
  lang: Lang;
  theme: ThemeMode;
  loadingList: boolean;
  onToggleLang: () => void;
  onSetTheme: (theme: ThemeMode) => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
  onLogout: () => void;
}

const INTEGRATION_SECTIONS = new Set<ActiveSection>(['google_calendar', 'whatsapp', 'portal_citas']);

export function AppHeader({
  activeSection,
  onSelectSection,
  currentUser,
  lang,
  theme,
  loadingList,
  onToggleLang,
  onSetTheme,
  onOpenSettings,
  onRefresh,
  onLogout,
}: Props) {
  const isEs = lang === 'es';
  const isAdmin = currentUser.rol === 'administrador';
  const canAccessPagos =
    currentUser.rol === 'administrador' ||
    currentUser.rol === 'asistente' ||
    currentUser.rol === 'recepcionista';
  const canViewReports =
    currentUser.rol === 'administrador' ||
    currentUser.rol === 'odontologo' ||
    currentUser.rol === 'especialista';

  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const integrationsRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const { voiceStatus, pendingDraft, activateAgent, openDock } = useApoloniaVoice();

  const isIntegrationActive = INTEGRATION_SECTIONS.has(activeSection);

  const initials = `${currentUser.nombre?.[0] || ''}${currentUser.apellidos?.[0] || ''}`.toUpperCase() || 'AP';

  function handleVoiceTrigger() {
    if (voiceStatus === 'off') {
      activateAgent();
      openDock('live');
    } else {
      openDock('live');
    }
  }

  // Close open dropdowns on click outside or Escape
  useEffect(() => {
    if (!integrationsOpen && !accountMenuOpen && !mobileMenuOpen) return;
    function onMouseDown(e: MouseEvent) {
      const target = e.target as Node;
      if (integrationsOpen && !integrationsRef.current?.contains(target)) {
        setIntegrationsOpen(false);
      }
      if (accountMenuOpen && !accountMenuRef.current?.contains(target)) {
        setAccountMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIntegrationsOpen(false);
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [integrationsOpen, accountMenuOpen, mobileMenuOpen]);

  function navigate(section: ActiveSection) {
    onSelectSection(section);
    setIntegrationsOpen(false);
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
  }

  const primaryItems: Array<{
    key: ActiveSection;
    label: string;
    icon: typeof Home;
    accent?: 'emerald';
  }> = [
    { key: 'inicio', label: isEs ? 'Inicio' : 'Home', icon: Home },
    { key: 'expedientes', label: isEs ? 'Expedientes' : 'Patients', icon: Users },
    ...(canAccessPagos
      ? [{ key: 'pagos' as ActiveSection, label: isEs ? 'Pagos' : 'Payments', icon: CreditCard, accent: 'emerald' as const }]
      : []),
    ...(canViewReports
      ? [{ key: 'reportes' as ActiveSection, label: isEs ? 'Reportes' : 'Reports', icon: BarChart3 }]
      : []),
    { key: 'catalogos', label: isEs ? 'Catálogos' : 'Catalogs', icon: Database },
  ];

  const integrationItems: Array<{
    key: ActiveSection;
    label: string;
    desc: string;
    icon: typeof Calendar;
    accent?: 'emerald';
  }> = [
    {
      key: 'google_calendar',
      label: 'Google Calendar',
      desc: isEs ? 'Sincronización OAuth2 de citas' : 'OAuth2 appointment sync',
      icon: Calendar,
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      desc: isEs ? 'Recordatorios Cloud API (Meta)' : 'Cloud API reminders (Meta)',
      icon: MessageCircle,
      accent: 'emerald',
    },
    {
      key: 'portal_citas',
      label: isEs ? 'Portal de Citas' : 'Booking Portal',
      desc: isEs ? 'Agenda pública online y horarios' : 'Public online booking & hours',
      icon: CalendarClock,
    },
  ];

  const activeSectionLabel =
    primaryItems.find((i) => i.key === activeSection)?.label ||
    integrationItems.find((i) => i.key === activeSection)?.label ||
    (isEs ? 'Inicio' : 'Home');

  return (
    <header className="no-print sticky top-0 z-40 bg-obsidian/95 backdrop-blur-md border-b border-white/10 shadow-lg shadow-black/15">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* ==================== TIER 1: BRAND + VOICE + ACCOUNT UTILITIES ==================== */}
        <div className="flex items-center justify-between h-15 sm:h-16 gap-2 sm:gap-4">
          {/* Official Apolonia Logo */}
          <button
            type="button"
            onClick={() => navigate('inicio')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 min-w-0"
          >
            <img
              src="/apolonia-icon.png"
              alt="Apolonia Logo"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white p-1 object-contain border border-cyanBrand/40 shadow-cyan-glow shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-base sm:text-xl tracking-tight text-white">
                Apolonia
              </span>
              <span className="font-display font-bold text-[8.5px] sm:text-[10px] tracking-[0.15em] text-cyanBrand uppercase mt-0.5">
                {isEs ? 'CLÍNICAS DENTALES' : 'DENTAL CLINICS'}
              </span>
            </div>
          </button>

          {/* Desktop & Tablet Compact Right Controls (md+) */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {/* Global Apolonia Voice Agent + Help Pill Group */}
            <div className="flex items-center rounded-xl bg-card border border-white/15 p-0.5">
              <button
                type="button"
                onClick={handleVoiceTrigger}
                title={
                  isEs
                    ? 'Agente de Voz Apolonia (Alt+V · o di "Apolonia activar")'
                    : 'Apolonia Voice Agent (Alt+V · or say "Apolonia activate")'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-bold transition-all cursor-pointer ${
                  voiceStatus === 'active'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : voiceStatus === 'standby'
                      ? 'bg-cyanBrand/15 text-cyanBrand'
                      : 'text-slate-200 hover:text-cyanBrand hover:bg-white/5'
                }`}
              >
                {voiceStatus === 'active' && (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-300" />
                  </span>
                )}
                {voiceStatus === 'off' ? (
                  <MicOff className="w-3.5 h-3.5 text-cyanBrand shrink-0" />
                ) : (
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {pendingDraft
                    ? isEs
                      ? 'Esperando...'
                      : 'Waiting...'
                    : voiceStatus === 'active'
                      ? isEs
                        ? 'Apolonia Activa'
                        : 'Voice Active'
                      : voiceStatus === 'standby'
                        ? isEs
                          ? 'Apolonia Espera'
                          : 'Voice Standby'
                        : isEs
                          ? 'Apolonia Voz'
                          : 'Apolonia Voice'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openDock('guide')}
                title={isEs ? 'Ayuda y Guía de Comandos de Voz' : 'Voice Command Help & Guide'}
                aria-label={isEs ? 'Ayuda de comandos de voz' : 'Voice command help'}
                className="p-1.5 rounded-[10px] text-cyanBrand hover:bg-cyanBrand/15 transition-all cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            {/* Refresh */}
            <button
              type="button"
              onClick={onRefresh}
              title={isEs ? 'Sincronizar datos' : 'Refresh data'}
              aria-label={isEs ? 'Sincronizar datos' : 'Refresh data'}
              className="p-2 rounded-xl bg-card border border-white/15 hover:border-cyanBrand/60 text-slate-300 hover:text-cyanBrand transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
            </button>

            {/* User & Preferences Dropdown (cleanly groups Config, Theme, Lang, Logout) */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((v) => !v);
                  setIntegrationsOpen(false);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl bg-card border transition-all cursor-pointer ${
                  accountMenuOpen
                    ? 'border-cyanBrand/70 ring-1 ring-cyanBrand/35'
                    : 'border-white/15 hover:border-cyanBrand/60'
                }`}
              >
                <span className="w-7 h-7 rounded-lg bg-cyanBrand/20 border border-cyanBrand/45 text-cyanBrand text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <div className="hidden lg:flex flex-col items-start leading-tight max-w-[150px]">
                  <span className="text-xs font-bold text-white truncate max-w-full">
                    {currentUser.nombre} {currentUser.apellidos}
                  </span>
                  <span className="text-[10px] text-cyanBrand capitalize truncate max-w-full">
                    {currentUser.especialidad || currentUser.rol}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-card border border-white/15 shadow-2xl p-2 z-50 space-y-1.5"
                >
                  <div className="px-2.5 py-2 rounded-xl bg-obsidian/70 border border-white/10">
                    <p className="text-xs font-bold text-white truncate">
                      {currentUser.nombre} {currentUser.apellidos}
                    </p>
                    <p className="text-[11px] text-cyanBrand capitalize truncate">
                      {currentUser.especialidad || currentUser.rol}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-cyanBrand transition-all cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-cyanBrand shrink-0" />
                    <span>{isEs ? 'Configuración y Personal' : 'Settings & Staff'}</span>
                  </button>

                  {/* Theme Switcher */}
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-obsidian/50 border border-white/10">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      {theme === 'dark' ? (
                        <Moon className="w-3.5 h-3.5 text-cyanBrand" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      {isEs ? 'Tema' : 'Theme'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSetTheme('dark')}
                        aria-pressed={theme === 'dark'}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                          theme === 'dark'
                            ? 'bg-cyanBrand text-obsidian'
                            : 'bg-white/5 text-slate-300 hover:text-white'
                        }`}
                      >
                        {isEs ? 'Oscuro' : 'Dark'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetTheme('light')}
                        aria-pressed={theme === 'light'}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                          theme === 'light'
                            ? 'bg-cyanBrand text-obsidian'
                            : 'bg-white/5 text-slate-300 hover:text-white'
                        }`}
                      >
                        {isEs ? 'Claro' : 'Light'}
                      </button>
                    </div>
                  </div>

                  {/* Language Switcher */}
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-obsidian/50 border border-white/10">
                    <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyanBrand" />
                      {isEs ? 'Idioma' : 'Language'}
                    </span>
                    <button
                      type="button"
                      onClick={onToggleLang}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyanBrand/20 text-[11px] font-bold cursor-pointer"
                    >
                      <span className={lang === 'es' ? 'text-cyanBrand' : 'text-slate-400'}>ES</span>
                      <span className="text-slate-500">|</span>
                      <span className={lang === 'en' ? 'text-cyanBrand' : 'text-slate-400'}>EN</span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-white/10">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>{isEs ? 'Cerrar sesión' : 'Sign out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Smartphone Compact Controls (< md: < 768px) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <span className="hidden min-[380px]:inline-block px-2 py-1 rounded-lg bg-cyanBrand/15 border border-cyanBrand/35 text-cyanBrand text-[11px] font-bold max-w-[92px] truncate">
              {activeSectionLabel}
            </span>
            <button
              type="button"
              onClick={handleVoiceTrigger}
              aria-label={isEs ? 'Agente de Voz Apolonia' : 'Apolonia Voice Agent'}
              className={`p-2 rounded-xl border cursor-pointer ${
                voiceStatus === 'active'
                  ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-300'
                  : voiceStatus === 'standby'
                    ? 'bg-cyanBrand/15 border-cyanBrand/50 text-cyanBrand'
                    : 'bg-card border-white/15 text-cyanBrand'
              }`}
            >
              {voiceStatus === 'off' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openDock('guide')}
              aria-label={isEs ? 'Guía de comandos de voz' : 'Voice command guide'}
              className="p-2 rounded-xl bg-card border border-white/15 text-cyanBrand cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? (isEs ? 'Cerrar menú' : 'Close menu') : isEs ? 'Abrir menú' : 'Open menu'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                mobileMenuOpen
                  ? 'bg-cyanBrand text-obsidian border-cyanBrand'
                  : 'bg-card border-white/15 text-white'
              }`}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span>{isEs ? 'Menú' : 'Menu'}</span>
            </button>
          </div>
        </div>

        {/* ==================== TIER 2: DEDICATED NAVIGATION BAR (md+: Tablet, Laptop & Desktop) ==================== */}
        <nav
          aria-label={isEs ? 'Navegación principal' : 'Primary navigation'}
          className="hidden md:flex items-center justify-between gap-2 py-2 border-t border-white/10"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {primaryItems.map(({ key, label, icon: Icon, accent }) => {
              const active = activeSection === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => navigate(key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? accent === 'emerald'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                        : 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}

            {isAdmin && (
              <div className="relative" ref={integrationsRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIntegrationsOpen((v) => !v);
                    setAccountMenuOpen(false);
                  }}
                  aria-expanded={integrationsOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isIntegrationActive
                      ? activeSection === 'whatsapp'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                        : 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/50'
                      : integrationsOpen
                        ? 'bg-white/10 text-white border border-white/20'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Plug className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isIntegrationActive
                      ? integrationItems.find((i) => i.key === activeSection)?.label
                      : isEs
                        ? 'Integraciones'
                        : 'Integrations'}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${integrationsOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {integrationsOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 mt-2 w-64 rounded-2xl bg-card border border-white/15 shadow-2xl p-1.5 z-50 space-y-1"
                  >
                    <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {isEs ? 'Integraciones y Portal' : 'Integrations & Portal'}
                    </p>
                    {integrationItems.map(({ key, label, desc, icon: Icon, accent }) => {
                      const active = activeSection === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="menuitem"
                          onClick={() => navigate(key)}
                          className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer ${
                            active
                              ? accent === 'emerald'
                                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                                : 'bg-cyanBrand/20 text-cyanBrand border border-cyanBrand/40'
                              : 'hover:bg-white/10 text-slate-200 border border-transparent'
                          }`}
                        >
                          <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold leading-tight">{label}</p>
                            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Subtle Role Pill on the right of Tier 2 */}
          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card/80 border border-white/10 text-[11px] font-semibold text-slate-300 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="capitalize">{currentUser.rol}</span>
          </span>
        </nav>
      </div>

      {/* ==================== SMARTPHONE DRAWER (< 768px) ==================== */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-obsidian/98 backdrop-blur-xl max-h-[calc(100vh-4rem)] overflow-y-auto shadow-2xl">
          <div className="max-w-7xl mx-auto px-4 py-4 space-y-4">
            {/* User summary */}
            <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-card border border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-cyanBrand/20 border border-cyanBrand/45 text-cyanBrand text-xs font-extrabold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {currentUser.nombre} {currentUser.apellidos}
                  </p>
                  <p className="text-[11px] text-cyanBrand capitalize truncate">
                    {currentUser.especialidad || currentUser.rol}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-obsidian border border-white/15 text-xs font-bold text-cyanBrand cursor-pointer shrink-0"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{isEs ? 'Config.' : 'Settings'}</span>
              </button>
            </div>

            {/* Quick Voice & Guide Row */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleVoiceTrigger();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 text-xs font-bold cursor-pointer"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>{isEs ? 'Agente de Voz' : 'Voice Agent'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openDock('guide');
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-cyanBrand/15 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{isEs ? 'Guía de Voz' : 'Voice Guide'}</span>
              </button>
            </div>

            {/* Primary Clinic Navigation (2-column grid) */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {isEs ? 'Menú Principal' : 'Main Menu'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {primaryItems.map(({ key, label, icon: Icon, accent }) => {
                  const active = activeSection === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => navigate(key)}
                      className={`flex items-center gap-2 px-3.5 py-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? accent === 'emerald'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                            : 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                          : 'bg-card text-slate-200 border-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Admin Integrations Group (2-column grid) */}
            {isAdmin && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  {isEs ? 'Integraciones y Portal' : 'Integrations & Portal'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {integrationItems.map(({ key, label, icon: Icon, accent }) => {
                    const active = activeSection === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => navigate(key)}
                        className={`flex items-center gap-2 px-3.5 py-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? accent === 'emerald'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                              : 'bg-cyanBrand/20 text-cyanBrand border-cyanBrand/50'
                            : 'bg-card text-slate-200 border-white/10'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Preferences & Logout */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-card border border-white/15">
                  <span className="text-[11px] text-slate-400 mr-0.5">{isEs ? 'Tema' : 'Theme'}</span>
                  <button
                    type="button"
                    onClick={() => onSetTheme('dark')}
                    aria-label="Dark"
                    className={`w-5 h-5 rounded-full bg-[#090D16] border cursor-pointer ${
                      theme === 'dark' ? 'border-cyanBrand ring-2 ring-cyanBrand/60' : 'border-slate-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => onSetTheme('light')}
                    aria-label="Light"
                    className={`w-5 h-5 rounded-full bg-white border cursor-pointer ${
                      theme === 'light' ? 'border-cyanBrand ring-2 ring-cyanBrand/60' : 'border-slate-300'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={onToggleLang}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-white/15 text-xs font-bold cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-cyanBrand" />
                  <span className={lang === 'es' ? 'text-cyanBrand' : 'text-slate-300'}>ES</span>
                  <span className="text-slate-500">|</span>
                  <span className={lang === 'en' ? 'text-cyanBrand' : 'text-slate-300'}>EN</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onRefresh();
                  }}
                  aria-label={isEs ? 'Sincronizar datos' : 'Refresh data'}
                  className="p-2 rounded-xl bg-card border border-white/15 text-slate-300 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-bold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{isEs ? 'Cerrar sesión' : 'Sign out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
