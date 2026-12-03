import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Edit3, FileText, History, ImagePlus, KeyRound, LockOpen, Save, Trash2, UserPlus, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { PlantillaRecetaEditor } from './PlantillaRecetaEditor';
import { RequiredMark } from './RequiredMark';
import type { Lang } from '../i18n/translations';
import type { AuditLog, StaffUserAdmin, UserProfile } from '../types/clinic';

interface Props {
  open: boolean;
  user: UserProfile;
  lang: Lang;
  onClose: () => void;
  onUserCreated: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

type ModalTab = 'staff_list' | 'new_staff' | 'clinica' | 'plantilla_receta' | 'audit' | 'password';

export function StaffAndSecurityModal({ open, user, lang, onClose, onUserCreated, onToast }: Props) {
  const isEs = lang === 'es';
  const isAdmin = user.rol === 'administrador';
  const canEditClinicConfig =
    user.rol === 'administrador' || user.rol === 'odontologo' || user.rol === 'especialista';

  const [tab, setTab] = useState<ModalTab>(isAdmin ? 'staff_list' : canEditClinicConfig ? 'clinica' : 'password');
  const [submitting, setSubmitting] = useState(false);

  // Clinic establishment config (Domicilio Completo y Logo para PDFs)
  const [clinicForm, setClinicForm] = useState({
    nombreEstablecimiento: 'Muluc Clinic EHR · Consultorio Dental',
    domicilioCompleto: '',
    telefonoEstablecimiento: '',
    logoBase64: '',
  });

  // Staff list + search + edit (Admin only)
  const [staffList, setStaffList] = useState<StaffUserAdmin[]>([]);
  const [staffSearch, setStaffSearch] = useState('');
  const [editingStaff, setEditingStaff] = useState<StaffUserAdmin | null>(null);
  const [editForm, setEditForm] = useState({
    nombre: '',
    apellidos: '',
    rol: 'odontologo',
    especialidad: '',
    cedulaProfesional: '',
    institucionEducativa: '',
    profesion: '',
    fechaExpedicionCedula: '',
    telefono: '',
    email: '',
    username: '',
    activo: true,
    nuevaPassword: '',
    desbloquearCuenta: false,
  });

  // Change password state
  const [passActual, setPassActual] = useState('');
  const [passNueva, setPassNueva] = useState('');

  // Create new staff user state (Admin only)
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [rol, setRol] = useState('odontologo');
  const [especialidad, setEspecialidad] = useState('');
  const [cedula, setCedula] = useState('');
  const [institucionEducativa, setInstitucionEducativa] = useState('');
  const [profesion, setProfesion] = useState('Cirujano Dentista');
  const [fechaExpedicionCedula, setFechaExpedicionCedula] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Audit logs (Admin only)
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const loadStaff = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await api.getStaffUsers();
      setStaffList(list);
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }, [isAdmin, onToast]);

  const loadClinicConfig = useCallback(async () => {
    if (!canEditClinicConfig) return;
    try {
      const cfg = await api.getConfiguracionClinica();
      setClinicForm({
        nombreEstablecimiento: cfg.nombreEstablecimiento || 'Muluc Clinic EHR · Consultorio Dental',
        domicilioCompleto: cfg.domicilioCompleto || '',
        telefonoEstablecimiento: cfg.telefonoEstablecimiento || '',
        logoBase64: cfg.logoBase64 || '',
      });
    } catch (err) {
      onToast((err as Error).message, true);
    }
  }, [canEditClinicConfig, onToast]);

  useEffect(() => {
    if (!open) return;
    if (isAdmin && tab === 'staff_list') {
      loadStaff();
    }
    if (canEditClinicConfig && tab === 'clinica') {
      loadClinicConfig();
    }
    if (isAdmin && tab === 'audit') {
      api
        .getAuditoria()
        .then(setAuditLogs)
        .catch((err) => onToast((err as Error).message, true));
    }
  }, [open, tab, isAdmin, canEditClinicConfig, loadStaff, loadClinicConfig, onToast]);

  if (!open) return null;

  function startEditing(item: StaffUserAdmin) {
    setEditingStaff(item);
    setEditForm({
      nombre: item.nombre,
      apellidos: item.apellidos,
      rol: item.rol,
      especialidad: item.especialidad || '',
      cedulaProfesional: item.cedulaProfesional || '',
      institucionEducativa: item.institucionEducativa || '',
      profesion: item.profesion || '',
      fechaExpedicionCedula: item.fechaExpedicionCedula || '',
      telefono: item.telefono || '',
      email: item.email,
      username: item.username,
      activo: item.activo,
      nuevaPassword: '',
      desbloquearCuenta: Boolean(item.bloqueadoHasta),
    });
  }

  function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/png') && !file.type.startsWith('image/jpeg')) {
      onToast(isEs ? 'Selecciona una imagen PNG o JPG para el logotipo.' : 'Please select a PNG or JPG image.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 360;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const dataUri = canvas.toDataURL('image/png');
        setClinicForm((prev) => ({ ...prev, logoBase64: dataUri }));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleSaveClinicConfig(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.saveConfiguracionClinica({
        nombreEstablecimiento: clinicForm.nombreEstablecimiento,
        domicilioCompleto: clinicForm.domicilioCompleto || null,
        telefonoEstablecimiento: clinicForm.telefonoEstablecimiento || null,
        logoBase64: clinicForm.logoBase64 || null,
      });
      await onUserCreated();
      onToast(
        isEs
          ? 'Configuración del establecimiento y logotipo guardados. Se aplicarán en Recetas, Consentimientos y Resúmenes PDF.'
          : 'Clinic establishment settings and logo saved.'
      );
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStaff(e: FormEvent) {
    e.preventDefault();
    if (!editingStaff) return;
    setSubmitting(true);
    try {
      await api.updateStaffUser(editingStaff.usuarioId, {
        nombre: editForm.nombre,
        apellidos: editForm.apellidos,
        rol: editForm.rol,
        especialidad: editForm.especialidad || null,
        cedulaProfesional: editForm.cedulaProfesional || null,
        institucionEducativa: editForm.institucionEducativa || null,
        profesion: editForm.profesion || null,
        fechaExpedicionCedula: editForm.fechaExpedicionCedula || null,
        telefono: editForm.telefono || null,
        email: editForm.email,
        username: editForm.username,
        activo: editForm.activo,
        nuevaPassword: editForm.nuevaPassword.trim() || null,
        desbloquearCuenta: editForm.desbloquearCuenta,
      });
      setEditingStaff(null);
      await loadStaff();
      await onUserCreated();
      onToast(isEs ? 'Datos del personal actualizados correctamente.' : 'Staff member updated.');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.changePassword(passActual, passNueva);
      setPassActual('');
      setPassNueva('');
      onToast(isEs ? 'Contraseña actualizada correctamente.' : 'Password updated.');
      onClose();
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await api.createStaffUser({
        nombre,
        apellidos,
        rol,
        especialidad: especialidad || null,
        cedulaProfesional: cedula || null,
        institucionEducativa: institucionEducativa || null,
        profesion: profesion || null,
        fechaExpedicionCedula: fechaExpedicionCedula || null,
        telefono: telefono || null,
        email,
        username,
        password,
      });
      setNombre('');
      setApellidos('');
      setEspecialidad('');
      setCedula('');
      setInstitucionEducativa('');
      setProfesion('Cirujano Dentista');
      setFechaExpedicionCedula('');
      setTelefono('');
      setEmail('');
      setUsername('');
      setPassword('');
      await loadStaff();
      await onUserCreated();
      onToast(
        isEs
          ? `Cuenta creada para ${created.nombre} ${created.apellidos} (@${created.username}).`
          : `Account created for ${created.nombre} (@${created.username}).`
      );
      setTab('staff_list');
    } catch (err) {
      onToast((err as Error).message, true);
    } finally {
      setSubmitting(false);
    }
  }

  const q = staffSearch.trim().toLowerCase();
  const filteredStaff = staffList.filter(
    (s) =>
      `${s.nombre} ${s.apellidos}`.toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q) ||
      s.rol.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      (s.especialidad || '').toLowerCase().includes(q)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        className={`w-full ${
          tab === 'plantilla_receta' ? 'max-w-5xl' : 'max-w-3xl'
        } rounded-3xl bg-card border border-white/15 p-6 sm:p-8 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto transition-all`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl text-white">
              {isEs ? 'Seguridad y Gestión de Personal' : 'Security & Staff Management'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {user.nombre} {user.apellidos} (@{user.username}) · {user.rol}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab('staff_list');
                  setEditingStaff(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  tab === 'staff_list'
                    ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                    : 'bg-obsidian border-white/10 text-slate-300'
                }`}
              >
                <Users className="w-4 h-4" />
                {isEs ? 'Lista de Personal' : 'Staff Directory'}
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px]">{staffList.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('new_staff')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  tab === 'new_staff'
                    ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                    : 'bg-obsidian border-white/10 text-slate-300'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                {isEs ? 'Nuevo usuario' : 'New staff'}
              </button>
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  tab === 'audit'
                    ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                    : 'bg-obsidian border-white/10 text-slate-300'
                }`}
              >
                <History className="w-4 h-4" />
                {isEs ? 'Auditoría' : 'Audit log'}
              </button>
            </>
          )}

          {canEditClinicConfig && (
            <>
              <button
                type="button"
                onClick={() => setTab('clinica')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  tab === 'clinica'
                    ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                    : 'bg-obsidian border-white/10 text-slate-300'
                }`}
              >
                <Building2 className="w-4 h-4" />
                {isEs ? 'Establecimiento' : 'Clinic Address'}
              </button>
              <button
                type="button"
                onClick={() => setTab('plantilla_receta')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  tab === 'plantilla_receta'
                    ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                    : 'bg-obsidian border-white/10 text-slate-300'
                }`}
              >
                <FileText className="w-4 h-4" />
                {isEs ? 'Plantilla Receta' : 'Rx Template'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setTab('password')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              tab === 'password'
                ? 'bg-cyanBrand/15 border-cyanBrand text-cyanBrand'
                : 'bg-obsidian border-white/10 text-slate-300'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            {isEs ? 'Mi contraseña' : 'My password'}
          </button>
        </div>

        {/* =================================================================== */}
        {/* TAB: LISTA DE PERSONAL Y EDICIÓN (SOLO ADMINISTRADOR)               */}
        {/* =================================================================== */}
        {tab === 'staff_list' && isAdmin && (
          <div className="space-y-4">
            {editingStaff ? (
              <form
                onSubmit={handleUpdateStaff}
                className="p-4 rounded-2xl bg-obsidian/90 border border-cyanBrand/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-cyanBrand">
                    {isEs ? `Editando a ${editingStaff.nombre} ${editingStaff.apellidos}` : `Editing ${editingStaff.nombre}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingStaff(null)}
                    className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> {isEs ? 'Volver a la lista' : 'Back to list'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Nombre(s)
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.nombre}
                      onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Apellidos
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.apellidos}
                      onChange={(e) => setEditForm({ ...editForm, apellidos: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Rol
                      <RequiredMark />
                    </label>
                    <select
                      value={editForm.rol}
                      disabled={editingStaff.usuarioId === user.usuarioId}
                      onChange={(e) => setEditForm({ ...editForm, rol: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm disabled:opacity-60"
                    >
                      <option value="odontologo">Odontólogo</option>
                      <option value="especialista">Especialista</option>
                      <option value="asistente">Asistente</option>
                      <option value="recepcionista">Recepcionista</option>
                      <option value="administrador">Administrador</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Especialidad</label>
                    <input
                      type="text"
                      value={editForm.especialidad}
                      onChange={(e) => setEditForm({ ...editForm, especialidad: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Cédula profesional</label>
                    <input
                      type="text"
                      value={editForm.cedulaProfesional}
                      onChange={(e) => setEditForm({ ...editForm, cedulaProfesional: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Institución Educativa</label>
                    <input
                      type="text"
                      value={editForm.institucionEducativa}
                      onChange={(e) => setEditForm({ ...editForm, institucionEducativa: e.target.value })}
                      placeholder="Ej. UNAM, IPN, UDG..."
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Profesión</label>
                    <input
                      type="text"
                      value={editForm.profesion}
                      onChange={(e) => setEditForm({ ...editForm, profesion: e.target.value })}
                      placeholder="Ej. Cirujano Dentista"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Fecha expedición cédula</label>
                    <input
                      type="date"
                      value={editForm.fechaExpedicionCedula}
                      onChange={(e) => setEditForm({ ...editForm, fechaExpedicionCedula: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Usuario de acceso
                      <RequiredMark />
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={editForm.username}
                      onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Correo electrónico
                      <RequiredMark />
                    </label>
                    <input
                      type="email"
                      required
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Teléfono</label>
                    <input
                      type="tel"
                      value={editForm.telefono}
                      onChange={(e) => setEditForm({ ...editForm, telefono: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Restablecer contraseña (dejar vacío para no cambiar)
                    </label>
                    <input
                      type="password"
                      minLength={8}
                      value={editForm.nuevaPassword}
                      onChange={(e) => setEditForm({ ...editForm, nuevaPassword: e.target.value })}
                      placeholder="Nueva contraseña (mín. 8 caracteres)"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-white/15 text-white text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-end gap-4 pb-2 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        disabled={editingStaff.usuarioId === user.usuarioId}
                        checked={editForm.activo}
                        onChange={(e) => setEditForm({ ...editForm, activo: e.target.checked })}
                        className="accent-cyanBrand"
                      />
                      Cuenta activa
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-amber-200">
                      <input
                        type="checkbox"
                        checked={editForm.desbloquearCuenta}
                        onChange={(e) => setEditForm({ ...editForm, desbloquearCuenta: e.target.checked })}
                        className="accent-cyanBrand"
                      />
                      <LockOpen className="w-3.5 h-3.5" /> Desbloquear intentos
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingStaff(null)}
                    className="px-4 py-2 rounded-xl bg-white/10 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs cursor-pointer"
                  >
                    {submitting ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <input
                  type="search"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder={isEs ? 'Buscar por nombre, usuario, rol o especialidad...' : 'Search staff...'}
                  className="w-full px-4 py-2.5 rounded-xl bg-obsidian border border-white/15 focus:border-cyanBrand text-white text-sm placeholder-slate-500"
                />

                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {filteredStaff.map((item) => {
                    const isLocked = item.bloqueadoHasta && new Date(item.bloqueadoHasta) > new Date();
                    return (
                      <div
                        key={item.usuarioId}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          item.activo ? 'bg-obsidian/80 border-white/10' : 'bg-obsidian/40 border-white/5 opacity-60'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-white">
                              {item.nombre} {item.apellidos}
                            </span>
                            <span className="font-mono text-xs text-cyanBrand">@{item.username}</span>
                            <span className="px-2 py-0.5 rounded-md bg-indigoBrand/30 text-indigo-200 text-[10px] font-bold uppercase">
                              {item.rol}
                            </span>
                            {!item.activo && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                                Inactivo
                              </span>
                            )}
                            {isLocked && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                                Bloqueado
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            {item.especialidad ? `${item.especialidad} · ` : ''}
                            {item.cedulaProfesional ? `Cédula: ${item.cedulaProfesional} · ` : ''}
                            {item.email}
                            {item.telefono ? ` · ${item.telefono}` : ''}
                          </p>
                          {item.ultimoAcceso && (
                            <p className="text-[11px] text-slate-500">
                              Último acceso: {new Date(item.ultimoAcceso).toLocaleString('es-MX')}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-cyanBrand/20 hover:text-cyanBrand text-slate-200 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isEs ? 'Editar' : 'Edit'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab: Change Password */}
        {tab === 'password' && (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Contraseña actual' : 'Current password'}
                <RequiredMark />
              </label>
              <input
                type="password"
                required
                value={passActual}
                onChange={(e) => setPassActual(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Nueva contraseña (mínimo 8 caracteres)' : 'New password (min 8 chars)'}
                <RequiredMark />
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={passNueva}
                onChange={(e) => setPassNueva(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-cyanBrand text-obsidian font-bold text-xs sm:text-sm cursor-pointer"
              >
                {submitting ? '...' : isEs ? 'Actualizar contraseña' : 'Update password'}
              </button>
            </div>
          </form>
        )}

        {/* Tab: Create Dentist / Staff User (Admin) */}
        {tab === 'new_staff' && isAdmin && (
          <form onSubmit={handleCreateStaff} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Nombre(s)
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Carlos"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Apellidos
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  value={apellidos}
                  onChange={(e) => setApellidos(e.target.value)}
                  placeholder="Ej. López Martínez"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Rol
                  <RequiredMark />
                </label>
                <select
                  value={rol}
                  onChange={(e) => setRol(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                >
                  <option value="odontologo">Odontólogo</option>
                  <option value="especialista">Especialista</option>
                  <option value="asistente">Asistente</option>
                  <option value="recepcionista">Recepcionista</option>
                  <option value="administrador">Administrador</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Especialidad</label>
                <input
                  type="text"
                  value={especialidad}
                  onChange={(e) => setEspecialidad(e.target.value)}
                  placeholder="Ej. Ortodoncia"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Cédula profesional</label>
                <input
                  type="text"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="Cédula profesional"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Institución Educativa</label>
                <input
                  type="text"
                  value={institucionEducativa}
                  onChange={(e) => setInstitucionEducativa(e.target.value)}
                  placeholder="Ej. UNAM"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Profesión</label>
                <input
                  type="text"
                  value={profesion}
                  onChange={(e) => setProfesion(e.target.value)}
                  placeholder="Ej. Cirujano Dentista"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Fecha expedición cédula</label>
                <input
                  type="date"
                  value={fechaExpedicionCedula}
                  onChange={(e) => setFechaExpedicionCedula(e.target.value)}
                  title="Fecha de expedición de cédula"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Correo electrónico
                  <RequiredMark />
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo@consultorio.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Teléfono</label>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Teléfono"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Usuario de acceso
                  <RequiredMark />
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ej. dr.lopez"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Contraseña inicial (mín. 8 chars)
                  <RequiredMark />
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigoBrand to-cyanBrand text-white font-bold text-xs sm:text-sm cursor-pointer"
              >
                {submitting ? '...' : isEs ? 'Crear cuenta de personal' : 'Create staff account'}
              </button>
            </div>
          </form>
        )}

        {/* Tab: Configuración del Establecimiento (Domicilio Completo para Recetas) */}
        {tab === 'clinica' && canEditClinicConfig && (
          <form onSubmit={handleSaveClinicConfig} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-cyanBrand/10 border border-cyanBrand/30 text-xs text-slate-200">
              {isEs
                ? 'El logotipo, nombre, teléfono y domicilio completo del establecimiento se autocompletan en los PDFs de Recetas Médicas, Consentimientos Informados y Resúmenes de Consulta.'
                : 'Clinic logo, name, phone, and address auto-fill in Medical Prescription, Informed Consent, and Consultation Summary PDFs.'}
            </div>

            {/* Logo del Establecimiento */}
            <div className="p-4 rounded-2xl bg-obsidian/80 border border-white/10 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-300">
                {isEs ? 'Logotipo de la Clínica (PNG o JPG · para encabezados PDF)' : 'Clinic Logo (PNG or JPG · for PDF headers)'}
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-white/95 border border-white/20 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                  {clinicForm.logoBase64 ? (
                    <img
                      src={clinicForm.logoBase64}
                      alt="Logo clínica"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <Building2 className="w-8 h-8 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyanBrand/20 hover:bg-cyanBrand/35 border border-cyanBrand/45 text-cyanBrand text-xs font-bold cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>{clinicForm.logoBase64 ? (isEs ? 'Cambiar logo' : 'Change logo') : isEs ? 'Subir logo' : 'Upload logo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                  </label>
                  {clinicForm.logoBase64 && (
                    <button
                      type="button"
                      onClick={() => setClinicForm((prev) => ({ ...prev, logoBase64: '' }))}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Quitar' : 'Remove'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Nombre del Establecimiento' : 'Clinic / Establishment Name'}
                <RequiredMark />
              </label>
              <input
                type="text"
                required
                value={clinicForm.nombreEstablecimiento}
                onChange={(e) => setClinicForm({ ...clinicForm, nombreEstablecimiento: e.target.value })}
                placeholder="Ej. Muluc Clinic · Consultorio Dental"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Domicilio Completo del Establecimiento' : 'Full Clinic Address'}
                <RequiredMark />
              </label>
              <textarea
                rows={3}
                required
                value={clinicForm.domicilioCompleto}
                onChange={(e) => setClinicForm({ ...clinicForm, domicilioCompleto: e.target.value })}
                placeholder="Calle, número exterior/interior, colonia, alcaldía/municipio, código postal, ciudad y estado..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {isEs ? 'Teléfono del Establecimiento' : 'Clinic Phone'}
              </label>
              <input
                type="tel"
                value={clinicForm.telefonoEstablecimiento}
                onChange={(e) => setClinicForm({ ...clinicForm, telefonoEstablecimiento: e.target.value })}
                placeholder="Ej. 55 1234 5678"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian border border-white/15 text-white text-sm"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-cyanBrand hover:bg-sky-300 disabled:opacity-60 text-obsidian font-extrabold text-xs sm:text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? '...' : isEs ? 'Guardar Configuración' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab: Plantilla de Receta PDF */}
        {tab === 'plantilla_receta' && canEditClinicConfig && (
          <PlantillaRecetaEditor canEdit={canEditClinicConfig} lang={lang} onToast={onToast} />
        )}

        {/* Tab: Audit Log (Admin) */}
        {tab === 'audit' && isAdmin && (
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400">Sin eventos registrados.</p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-obsidian/80 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold mr-2 ${
                        log.evento.includes('FALLIDO') || log.evento.includes('BLOQUEADA')
                          ? 'bg-rose-500/20 text-rose-200'
                          : 'bg-cyanBrand/20 text-cyanBrand'
                      }`}
                    >
                      {log.evento}
                    </span>
                    <span className="text-white font-semibold">{log.identificadorIntentado}</span>
                    {log.detalle ? <span className="text-slate-400 ml-2">· {log.detalle}</span> : null}
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {new Date(log.creadoEn).toLocaleString('es-MX')}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
