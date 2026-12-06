export interface UserProfile {
  usuarioId: string;
  personalId: string;
  username: string;
  email: string;
  nombre: string;
  apellidos: string;
  rol: 'odontologo' | 'especialista' | 'asistente' | 'recepcionista' | 'administrador' | string;
  especialidad?: string | null;
  cedulaProfesional?: string | null;
  institucionEducativa?: string | null;
  profesion?: string | null;
  fechaExpedicionCedula?: string | null;
  debeCambiarPassword: boolean;
  ultimoAcceso?: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface AuditLog {
  id: string;
  identificadorIntentado: string;
  evento: string;
  ipAddress?: string | null;
  detalle?: string | null;
  creadoEn: string;
}

export interface StaffUserAdmin {
  usuarioId: string;
  personalId: string;
  username: string;
  nombre: string;
  apellidos: string;
  rol: string;
  especialidad?: string | null;
  cedulaProfesional?: string | null;
  institucionEducativa?: string | null;
  profesion?: string | null;
  fechaExpedicionCedula?: string | null;
  telefono?: string | null;
  email: string;
  activo: boolean;
  bloqueadoHasta?: string | null;
  ultimoAcceso?: string | null;
}

export interface DashboardKpis {
  totalPacientes: number;
  citasProgramadas: number;
  totalConsultas: number;
  totalRecaudado: number;
  saldoPendienteTotal: number;
}

export interface Personal {
  id: string;
  nombre: string;
  apellidos: string;
  rol: string;
  especialidad?: string | null;
  cedulaProfesional?: string | null;
  institucionEducativa?: string | null;
  profesion?: string | null;
  fechaExpedicionCedula?: string | null;
  telefono?: string | null;
  email: string;
}

export interface ConfiguracionClinica {
  nombreEstablecimiento: string;
  domicilioCompleto?: string | null;
  telefonoEstablecimiento?: string | null;
  logoBase64?: string | null;
}

export type TamanoPapelReceta = 'LETTER' | 'HALF_LETTER' | 'A4' | 'A5';
export type OrientacionReceta = 'PORTRAIT' | 'LANDSCAPE';
export type PosicionLogoReceta = 'IZQUIERDA' | 'CENTRO' | 'DERECHA';
export type AccionEmitirReceta = 'ABRIR' | 'DESCARGAR' | 'ABRIR_Y_DESCARGAR' | 'NINGUNA';

export interface PlantillaRecetaConfig {
  colorPrimario: string;
  colorSecundario: string;
  colorFondoEncabezado: string;
  tituloDocumento: string;
  subtituloEncabezado?: string | null;
  mostrarLogo: boolean;
  posicionLogo: PosicionLogoReceta;
  mostrarDomicilio: boolean;
  mostrarTelefono: boolean;
  mostrarFolio: boolean;
  mostrarFecha: boolean;
  tamanoPapel: TamanoPapelReceta;
  orientacion: OrientacionReceta;
  margenMm: number;
  mostrarInstitucionCedula: boolean;
  mostrarAlergias: boolean;
  mostrarDiagnostico: boolean;
  mostrarPesoEdad: boolean;
  mostrarVigencia: boolean;
  textoLegal?: string | null;
  textoPiePagina?: string | null;
  etiquetaFirma: string;
  accionAlEmitir: AccionEmitirReceta;
}

export interface CatalogoTratamiento {
  id: string;
  codigo: string;
  nombre: string;
  categoria: string;
  herramientaActiva?: string | null;
  descripcion?: string | null;
  precioBase: number;
  duracionEstimadaMin: number;
  activo?: boolean;
}

export interface CatalogoConsultorio {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion?: string | null;
  equipamiento?: string | null;
  activo: boolean;
}

export interface CatalogoMedicamento {
  id: string;
  codigo: string;
  nombre: string;
  clasificacionId?: string | null;
  clasificacionCodigo?: string | null;
  clasificacionNombre?: string | null;
  principioActivo?: string | null;
  presentacion?: string | null;
  dosisSugerida?: string | null;
  frecuenciaSugerida?: string | null;
  duracionSugerida?: string | null;
  viaAdministracion: string;
  indicacionesDefault?: string | null;
  activo: boolean;
}

export interface CatalogoTipoArchivo {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  extensionesPermitidas: string;
  activo: boolean;
}

export interface CatalogoRecomendacionPostop {
  id: string;
  codigo: string;
  titulo: string;
  categoria: string;
  contenido: string;
  activo: boolean;
}

export interface CatalogoAseguradora {
  id: string;
  codigo: string;
  nombre: string;
  telefonoContacto?: string | null;
  notas?: string | null;
  activo: boolean;
}

export interface CatalogoAntecedentePatologico {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
}

export interface CatalogoClasificacionMedicamento {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
}

export interface CatalogoProcedimiento {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo: boolean;
}

export interface CatalogoCie10 {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  totalUsos?: number;
}

export interface CatalogoPlantillaConsentimiento {
  id: string;
  codigo: string;
  nombre: string;
  procedimientoRelacionado?: string | null;
  cuerpoPlantilla: string;
  riesgosDefault: string;
  beneficiosDefault?: string | null;
  alternativasDefault?: string | null;
  cuidadosDefault?: string | null;
  requiereTestigos: boolean;
  activo: boolean;
}

export interface HabitosPersonales {
  fuma: 'Frecuente' | 'Poco Frecuente' | 'Nunca' | string;
  consumeAlcohol: 'Frecuente' | 'Poco Frecuente' | 'Nunca' | string;
  drogas: 'Frecuente' | 'Poco Frecuente' | 'Nunca' | string;
  manias: string;
  sueno: 'Bueno' | 'Regular' | 'Malo' | string;
  alimentacion: 'Bueno' | 'Regular' | 'Malo' | string;
}

export interface HabitosBucales {
  cepillado: '1 Vez' | '2 Veces' | '3 Veces' | '+3 Veces' | string;
  usoHiloDental: 'Frecuente' | 'Poco Frecuente' | 'Nunca' | string;
  enjuagueBucal: 'Frecuente' | 'Poco Frecuente' | 'Nunca' | string;
  otroHabito: string;
}

export interface SignosVitalesIniciales {
  peso: string;
  talla: string;
  presion: string;
  saturacionOxigeno: string;
  frecuenciaCardiaca: string;
  frecuenciaRespiratoria: string;
}

export interface PacienteResumen {
  id: string;
  numeroExpediente: string;
  nombre: string;
  apellidos: string;
  fechaNacimiento: string;
  edad: number;
  sexo: string;
  grupoSanguineo?: string | null;
  telefonoPrincipal: string;
  email?: string | null;
  alertaMedica?: string | null;
  alergiasActivas?: string | null;
  totalConsultas: number;
  ultimaConsulta?: string | null;
}

export interface PacienteDetalle {
  id: string;
  numeroExpediente: string;
  nombre: string;
  apellidos: string;
  fechaNacimiento: string;
  edad: number;
  sexo: string;
  documentoIdentidad?: string | null;
  telefonoPrincipal: string;
  telefonoSecundario?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  codigoPostal?: string | null;
  ocupacion?: string | null;
  grupoSanguineo?: string | null;
  contactoEmergenciaNombre?: string | null;
  contactoEmergenciaRelacion?: string | null;
  contactoEmergenciaTelefono?: string | null;
  aseguradora?: string | null;
  numeroPoliza?: string | null;
  notasAdministrativas?: string | null;
}

export interface HistorialClinico {
  id: string;
  pacienteId: string;
  motivoConsultaInicial?: string | null;
  antecedentesMedicos?: string | null;
  antecedentesFamiliares?: string | null;
  antecedentesOdontologicos?: string | null;
  primeraVezOdontologia?: boolean;
  medicamentosActuales?: string | null;
  esDiabetico: boolean;
  detalleAtencionDiabetes?: string | null;
  enAtencionCancer: boolean;
  detalleAtencionCancer?: string | null;
  esHipertenso: boolean;
  tieneCardiopatia: boolean;
  tieneProblemasCoagulacion: boolean;
  estaEmbarazada: boolean;
  fuma: boolean;
  consumeAlcohol: boolean;
  frecuenciaCepilladoDiario?: number | null;
  usaHiloDental: boolean;
  ultimaVisitaDental?: string | null;
  atencionUrgencia?: boolean;
  sintomaUrgencia?: string | null;
  alertaMedica?: string | null;
  observacionesGenerales?: string | null;
  habitosPersonales?: HabitosPersonales | null;
  habitosBucales?: HabitosBucales | null;
  signosVitalesIniciales?: SignosVitalesIniciales | null;
}

export interface Alergia {
  id: string;
  pacienteId: string;
  tipo: string;
  medicamentoId?: string | null;
  medicamentoCodigo?: string | null;
  medicamentoNombre?: string | null;
  clasificacionMedicamentoId?: string | null;
  clasificacionMedicamentoNombre?: string | null;
  sustancia: string;
  reaccion?: string | null;
  severidad: 'leve' | 'moderada' | 'severa';
  activa: boolean;
  creadoEn: string;
}

export interface Cita {
  id: string;
  pacienteId: string;
  numeroExpediente: string;
  pacienteNombre: string;
  odontologoId: string;
  odontologoNombre: string;
  especialidad?: string | null;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  duracionMinutos: number;
  motivo: string;
  estado: string;
  consultorioSala?: string | null;
  esPrimeraVez: boolean;
  notas?: string | null;
  googleEventId?: string | null;
  googleEventLink?: string | null;
  googleSyncStatus?: string | null;
  googleSyncError?: string | null;
  recordatorioEnviado?: boolean;
  recordatorioEnviadoEn?: string | null;
  whatsappSyncError?: string | null;
  origen?: string | null;
}

export interface CrearCitaResponse {
  id: string;
  googleSyncStatus?: string | null;
  googleEventId?: string | null;
  googleEventLink?: string | null;
  googleSyncError?: string | null;
}

export interface GoogleCalendarConfig {
  habilitado: boolean;
  googleClientId?: string | null;
  clientSecretConfigurado: boolean;
  conectado: boolean;
  googleEmail?: string | null;
  calendarId: string;
  calendarNombre?: string | null;
  zonaHoraria: string;
  enviarInvitacionPaciente: boolean;
  redirectUri: string;
  conectadoEn?: string | null;
  ultimoError?: string | null;
}

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  primary: boolean;
  timeZone: string;
}

export interface GoogleSyncResult {
  status: string;
  eventId?: string | null;
  eventLink?: string | null;
  error?: string | null;
}

export interface WhatsappConfig {
  habilitado: boolean;
  phoneNumberId?: string | null;
  accessTokenConfigurado: boolean;
  apiVersion: string;
  nombrePlantilla: string;
  idiomaPlantilla: string;
  usarPlantillaHolaMundo: boolean;
  horasAnticipacion: number;
  enviarAlAgendar: boolean;
  codigoPaisDefault: string;
  zonaHoraria: string;
  ultimoError?: string | null;
}

export interface WhatsappSendResult {
  ok: boolean;
  messageId?: string | null;
  telefonoDestino: string;
  error?: string | null;
}

export interface WhatsappLog {
  id: string;
  citaId?: string | null;
  pacienteId?: string | null;
  pacienteNombre: string;
  telefonoDestino: string;
  tipo: string;
  estado: string;
  whatsappMessageId?: string | null;
  detalleError?: string | null;
  enviadoEn: string;
}

export interface DiaHorario {
  dia: string;
  etiqueta: string;
  activo: boolean;
  horaInicio: string;
  horaFin: string;
  descansoInicio?: string | null;
  descansoFin?: string | null;
}

export interface AgendaPublicaConfig {
  habilitada: boolean;
  duracionCitaMin: number;
  anticipacionMinHoras: number;
  diasAnticipacionMax: number;
  consultarGoogleFreebusy: boolean;
  consultorioDefault: string;
  zonaHoraria: string;
  mensajeBienvenida: string;
  horarioSemanal: DiaHorario[];
}

export interface PublicDoctor {
  id: string;
  nombreCompleto: string;
  especialidad?: string | null;
}

export interface PublicMotivo {
  id: string;
  nombre: string;
  categoria: string;
  duracionEstimadaMin: number;
}

export interface PublicAgendaInfo {
  habilitada: boolean;
  mensajeBienvenida: string;
  duracionCitaMin: number;
  anticipacionMinHoras: number;
  diasAnticipacionMax: number;
  zonaHoraria: string;
  googleCalendarActivo: boolean;
  horarioSemanal: DiaHorario[];
  odontologos: PublicDoctor[];
  motivos: PublicMotivo[];
}

export interface SlotDisponible {
  inicioIso: string;
  finIso: string;
  horaEtiqueta: string;
  odontologoId: string;
  odontologoNombre: string;
}

export interface DisponibilidadDia {
  fecha: string;
  diaActivo: boolean;
  fuenteGoogleActiva: boolean;
  slots: SlotDisponible[];
}

export interface CitaPublicaConfirmada {
  citaId: string;
  numeroExpediente: string;
  pacienteNuevo: boolean;
  pacienteNombre: string;
  odontologoNombre: string;
  consultorioSala: string;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  motivo: string;
  googleSyncStatus?: string | null;
  googleEventLink?: string | null;
}

export interface ConsultaEvolucion {
  id: string;
  pacienteId: string;
  citaId?: string | null;
  odontologoId: string;
  odontologoNombre: string;
  fechaConsulta: string;
  motivoConsulta: string;
  signosVitales?: Record<string, string | number> | null;
  exploracionClinica?: string | null;
  diagnostico: string;
  codigoCie10?: string | null;
  procedimientoRealizado?: string | null;
  piezasDentales?: string | null;
  indicacionesPostoperatorias?: string | null;
}

export interface PlanTratamientoItem {
  id: string;
  planId: string;
  tratamientoId: string;
  tratamientoCodigo: string;
  tratamientoNombre: string;
  tratamientoCategoria: string;
  piezaDental?: string | null;
  descripcionPersonalizada?: string | null;
  cantidad: number;
  precioUnitario: number;
  descuentoPorcentaje: number;
  subtotal: number;
  orden: number;
  estado: string;
  fechaRealizacion?: string | null;
}

export interface PlanTratamiento {
  id: string;
  folio: string;
  pacienteId: string;
  odontologoId: string;
  odontologoNombre: string;
  nombre: string;
  descripcion?: string | null;
  estado: string;
  fechaInicio?: string | null;
  fechaFinEstimada?: string | null;
  items: PlanTratamientoItem[];
}

export interface PresupuestoResumen {
  presupuestoId: string;
  presupuestoFolio: string;
  presupuestoEstado: string;
  fechaEmision: string;
  fechaVigencia: string;
  planId: string;
  planFolio: string;
  planNombre: string;
  totalPresupuestado: number;
  totalPagado: number;
  saldoPendiente: number;
  porcentajePagado: number;
}

export interface Pago {
  id: string;
  folioRecibo: string;
  pacienteId: string;
  presupuestoId?: string | null;
  presupuestoFolio?: string | null;
  citaId?: string | null;
  monto: number;
  metodoPago: string;
  estado: string;
  fechaPago: string;
  referenciaTransaccion?: string | null;
  concepto: string;
  notas?: string | null;
}

export interface RecetaMedicamento {
  id: string;
  medicamento: string;
  presentacion?: string | null;
  dosis: string;
  frecuencia: string;
  duracion: string;
  viaAdministracion: string;
  indicacionesEspecificas?: string | null;
  orden: number;
}

export interface RecetaMedica {
  id: string;
  folio: string;
  pacienteId: string;
  consultaId?: string | null;
  odontologoId: string;
  odontologoNombre: string;
  cedulaProfesional?: string | null;
  doctorInstitucionEducativa?: string | null;
  doctorProfesion?: string | null;
  doctorFechaExpedicionCedula?: string | null;
  domicilioEstablecimiento?: string | null;
  doctorFirma?: string | null;
  pacienteEdad?: number | null;
  pacientePeso?: string | null;
  fechaEmision: string;
  diagnosticoResumen?: string | null;
  instruccionesAdministracion?: string | null;
  advertenciasRelevantes?: string | null;
  indicacionesAlimentos?: string | null;
  indicacionesAdicionales?: string | null;
  recomendacionPostoperatoria?: string | null;
  recomendacionGeneral?: string | null;
  indicacionesGenerales?: string | null;
  vigenciaDias: number;
  medicamentos: RecetaMedicamento[];
}

export interface ArchivoClinico {
  id: string;
  pacienteId: string;
  consultaId?: string | null;
  planId?: string | null;
  tipo: string;
  titulo: string;
  descripcion?: string | null;
  piezasDentales?: string | null;
  fechaToma: string;
  nombreArchivoOriginal: string;
  rutaAlmacenamiento: string;
  mimeType: string;
  tamanoBytes: number;
  archivoLocalDisponible: boolean;
  creadoEn: string;
}

export type OdontogramaSurfaceKey = 'top' | 'bottom' | 'left' | 'right' | 'center';

export type OdontogramaSurfaceCondition = 'caries' | 'obturacion' | 'sellante' | 'fractura';

export type OdontogramaToothState =
  | 'normal'
  | 'ausente'
  | 'extraccion_indicada'
  | 'corona'
  | 'endodoncia'
  | 'implante'
  | 'protesis';

export interface OdontogramaPieza {
  estado?: OdontogramaToothState;
  superficies?: Partial<Record<OdontogramaSurfaceKey, OdontogramaSurfaceCondition | null>>;
  nota?: string;
}

export interface Odontograma {
  id?: string | null;
  pacienteId: string;
  tipoDenticion: 'adulto' | 'infantil' | 'mixta';
  piezas: Record<string, OdontogramaPieza>;
  observaciones?: string | null;
  actualizadoEn?: string | null;
}

export interface OdontogramaHistorialItem {
  id: string;
  pacienteId: string;
  consultaId?: string | null;
  citaId?: string | null;
  motivoConsulta?: string | null;
  consultaDiagnostico?: string | null;
  fechaConsulta: string;
  tipoDenticion: 'adulto' | 'infantil' | 'mixta';
  piezas: Record<string, OdontogramaPieza>;
  observaciones?: string | null;
  registradoPorId?: string | null;
  registradoPorNombre?: string | null;
  creadoEn: string;
}

export interface ConsentimientoInformado {
  id: string;
  folio: string;
  pacienteId: string;
  consultaId?: string | null;
  plantillaId?: string | null;
  odontologoId: string;
  tituloDocumento: string;
  procedimiento?: string | null;
  diagnostico?: string | null;
  tratamientoDescripcion: string;
  piezasDentales?: string | null;
  riesgos: string;
  beneficios?: string | null;
  alternativas?: string | null;
  cuidados?: string | null;
  textoFinalResuelto: string;
  clinicaNombre?: string | null;
  clinicaDomicilio?: string | null;
  doctorNombre?: string | null;
  doctorProfesion?: string | null;
  doctorCedula?: string | null;
  pacienteNombre?: string | null;
  pacienteEdad?: string | null;
  pacienteAlergias?: string | null;
  nombreTutorLegal?: string | null;
  parentescoTutor?: string | null;
  requiereTestigos: boolean;
  testigo1Nombre?: string | null;
  testigo2Nombre?: string | null;
  estado: 'emitido' | 'firmado' | 'anulado' | string;
  fechaEmision: string;
}

export interface ExpedienteCompleto {
  paciente: PacienteDetalle;
  historialClinico: HistorialClinico | null;
  alergias: Alergia[];
  citas: Cita[];
  consultas: ConsultaEvolucion[];
  planesTratamiento: PlanTratamiento[];
  presupuestos: PresupuestoResumen[];
  pagos: Pago[];
  recetas: RecetaMedica[];
  archivos: ArchivoClinico[];
  odontograma?: Odontograma | null;
  odontogramaHistorial?: OdontogramaHistorialItem[];
  consentimientos?: ConsentimientoInformado[];
}

// =============================================================================
// Reportes y Estadísticas
// =============================================================================
export interface ReporteFiltros {
  desde?: string;
  hasta?: string;
  odontologoId?: string;
  sexo?: string;
}

export interface LabelCountItem {
  codigo?: string | null;
  label: string;
  count: number;
  monto: number;
}

export interface SerieMensualItem {
  periodo: string;
  valor1: number;
  valor2: number;
  monto: number;
}

export interface GrupoEtarioSexoItem {
  rangoEdad: string;
  femenino: number;
  masculino: number;
  otro: number;
}

export interface DeudorResumenItem {
  pacienteId: string;
  numeroExpediente: string;
  pacienteNombre: string;
  telefono: string;
  presupuestado: number;
  pagado: number;
  saldoPendiente: number;
}

export interface AtencionReporte {
  totalConsultas: number;
  totalCitas: number;
  citasCompletadas: number;
  citasCanceladas: number;
  citasNoAsistio: number;
  pacientesUnicosAtendidos: number;
  citasPrimeraVez: number;
  citasSubsecuentes: number;
  tasaAsistenciaPct: number;
  tasaInasistenciaPct: number;
  tendenciaMensual: SerieMensualItem[];
  citasPorEstado: LabelCountItem[];
  consultasPorOdontologo: LabelCountItem[];
  citasPorConsultorio: LabelCountItem[];
  citasPorOrigen: LabelCountItem[];
}

export interface EpidemiologiaReporte {
  totalConsultasConCie10: number;
  totalOdontogramasEvaluados: number;
  totalHallazgosOdontograma: number;
  promedioHallazgosPorPaciente: number;
  pacientesConCariesPct: number;
  casosUrgencia: number;
  topDiagnosticosCie10: LabelCountItem[];
  hallazgosPorTipo: LabelCountItem[];
  topPiezasFdiAfectadas: LabelCountItem[];
}

export interface DemografiaRiesgoReporte {
  totalPacientesActivos: number;
  pacientesNuevosPeriodo: number;
  edadPromedio: number;
  pacientesConComorbilidadPct: number;
  pacientesConAlergiasPct: number;
  distribucionEdadSexo: GrupoEtarioSexoItem[];
  prevalenciaPatologias: LabelCountItem[];
  topAlergias: LabelCountItem[];
  distribucionAseguradoras: LabelCountItem[];
}

export interface FinanzasReporte {
  totalCobradoPeriodo: number;
  totalPresupuestadoPeriodo: number;
  saldoPendienteTotal: number;
  ticketPromedioPago: number;
  totalPagosPeriodo: number;
  presupuestosEmitidos: number;
  presupuestosAprobados: number;
  tasaAceptacionPct: number;
  ingresosMensuales: SerieMensualItem[];
  ingresosPorMetodoPago: LabelCountItem[];
  ingresosPorOdontologo: LabelCountItem[];
  carteraPendiente: DeudorResumenItem[];
}

export interface TratamientosReporte {
  totalItemsPlaneados: number;
  itemsCompletados: number;
  itemsPendientes: number;
  itemsEnProgreso: number;
  tasaCompletadoPct: number;
  montoTotalPlaneado?: number | null;
  incluyeMontos: boolean;
  topTratamientos: LabelCountItem[];
  porCategoriaProcedimiento: LabelCountItem[];
  porEstadoItem: LabelCountItem[];
}

export interface FarmacoLegalReporte {
  totalRecetas: number;
  totalMedicamentosPrescritos: number;
  totalConsentimientos: number;
  consentimientosFirmados: number;
  consentimientosEmitidos: number;
  consentimientosAnulados: number;
  tasaFirmaPct: number;
  topMedicamentos: LabelCountItem[];
  recetasPorVia: LabelCountItem[];
  consentimientosPorEstado: LabelCountItem[];
  consentimientosPorProcedimiento: LabelCountItem[];
}
