'use client';

import { useCallback, useEffect, useState } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { db, firebaseConfig } from '@/lib/firebase';
import {
  formatCurrency,
  formatDateShort,
  getStatusBadgeClasses,
  isAdminEmail,
  parseFirestoreDate,
} from '@/lib/admin';
import SortableHeader, {
  SortConfig,
  toggleSort,
} from '@/components/admin/SortableHeader';
import {
  Search,
  RefreshCw,
  Plus,
  Edit3,
  Trash2,
  X,
  Save,
  Mail,
  MapPin,
  Calendar,
  Car,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';

interface AdminUserRecord {
  id: string;
  uid: string;
  nombre: string;
  email: string;
  rol: string;
  telefono: string;
  direccion: string;
  ciudad: string;
  estado: string;
  codigoPostal: string;
  activo: boolean;
  fechaRegistro?: unknown;
  notasAdmin: string;
}

interface UserReservationSummary {
  id: string;
  clienteId?: string;
  email?: string;
  nombreAuto: string;
  fechaInicio: string;
  fechaFin: string;
  total: number;
  estado: string;
}

export default function AdminUsuariosPage() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [reservations, setReservations] = useState<UserReservationSummary[]>([]);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'cliente' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  type UserSortKey =
    | 'nombre'
    | 'email'
    | 'rol'
    | 'ubicacion'
    | 'reservas'
    | 'fechaRegistro'
    | 'activo';
  const [userSort, setUserSort] = useState<SortConfig<UserSortKey> | null>(null);

  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [editForm, setEditForm] = useState({
    nombre: '',
    telefono: '',
    direccion: '',
    ciudad: '',
    estado: '',
    codigoPostal: '',
    activo: true,
    notasAdmin: '',
  });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminUserRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createForm, setCreateForm] = useState({
    nombre: '',
    email: '',
    password: '',
    telefono: '',
    rol: 'cliente',
    direccion: '',
    ciudad: '',
    estado: '',
    notasAdmin: '',
  });

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const loadData = useCallback(async () => {
    const [usersRes, rentalsRes] = await Promise.allSettled([
      getDocs(collection(db, 'usuarios')),
      getDocs(collection(db, 'rentals')),
    ]);

    if (usersRes.status === 'fulfilled') {
      const list: AdminUserRecord[] = usersRes.value.docs.map((d) => {
        const data = d.data();
        const email = String(data.email || '');
        const resolvedRole = isAdminEmail(email)
          ? 'admin'
          : String(data.rol || 'cliente').toLowerCase();

        return {
          id: d.id,
          uid: String(data.uid || d.id),
          nombre: String(data.nombre || 'Sin nombre'),
          email,
          rol: resolvedRole,
          telefono: String(data.telefono || ''),
          direccion: String(data.direccion || ''),
          ciudad: String(data.ciudad || ''),
          estado: String(data.estado || ''),
          codigoPostal: String(data.codigoPostal || ''),
          activo: data.activo !== false,
          fechaRegistro: data.fechaRegistro,
          notasAdmin: String(data.notasAdmin || ''),
        };
      });

      list.sort((a, b) => {
        const tA = parseFirestoreDate(a.fechaRegistro)?.getTime() || 0;
        const tB = parseFirestoreDate(b.fechaRegistro)?.getTime() || 0;
        return tB - tA;
      });
      setUsers(list);
    } else {
      showToast('error', 'No se pudo cargar la colección "usuarios" desde la base de datos.');
    }

    if (rentalsRes.status === 'fulfilled') {
      const list: UserReservationSummary[] = rentalsRes.value.docs.map((d) => {
        const data = d.data();
        const rawStatus = String(data.status || 'Pendiente');
        return {
          id: d.id,
          clienteId: typeof data.userId === 'string' ? data.userId : undefined,
          email: typeof data.email === 'string' ? data.email.toLowerCase() : undefined,
          nombreAuto: String(data.nombreAuto || data.vehicleType || 'Vehículo'),
          fechaInicio: String(data.pickupDate || '—'),
          fechaFin: String(data.returnDate || '—'),
          total: Number(data.total || 0),
          estado: rawStatus.toLowerCase() === 'confirmada' ? 'Aprobada' : rawStatus,
        };
      });
      setReservations(list);
    }

    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadData();
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadData]);

  const handleReload = () => {
    setLoading(true);
    void loadData();
  };

  const getUserReservations = (u: AdminUserRecord) => {
    const emailLower = u.email.trim().toLowerCase();
    return reservations.filter(
      (r) =>
        (r.clienteId && r.clienteId === u.uid) ||
        (emailLower && r.email && r.email === emailLower)
    );
  };

  const openUserModal = (u: AdminUserRecord) => {
    setSelectedUser(u);
    setEditForm({
      nombre: u.nombre,
      telefono: u.telefono,
      direccion: u.direccion,
      ciudad: u.ciudad,
      estado: u.estado,
      codigoPostal: u.codigoPostal,
      activo: u.activo,
      notasAdmin: u.notasAdmin,
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const isPrimaryAdmin = isAdminEmail(selectedUser.email);
    const nextActive = isPrimaryAdmin ? true : editForm.activo;

    setSaving(true);
    try {
      await updateDoc(doc(db, 'usuarios', selectedUser.id), {
        nombre: editForm.nombre.trim(),
        telefono: editForm.telefono.trim(),
        direccion: editForm.direccion.trim(),
        ciudad: editForm.ciudad.trim(),
        estado: editForm.estado.trim(),
        codigoPostal: editForm.codigoPostal.trim(),
        activo: nextActive,
        notasAdmin: editForm.notasAdmin.trim(),
        ultimaActualizacion: new Date().toISOString(),
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === selectedUser.id
            ? {
                ...u,
                ...editForm,
                activo: nextActive,
              }
            : u
        )
      );
      setSelectedUser(null);
      showToast('success', `Usuario "${editForm.nombre}" actualizado correctamente.`);
    } catch (error) {
      console.error('Error actualizando usuario:', error);
      showToast('error', 'No se pudo actualizar el usuario en la base de datos.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: AdminUserRecord) => {
    if (isAdminEmail(u.email)) {
      showToast('error', 'No se puede desactivar la cuenta administradora principal.');
      return;
    }

    const nextActive = !u.activo;
    try {
      await updateDoc(doc(db, 'usuarios', u.id), {
        activo: nextActive,
        ultimaActualizacion: new Date().toISOString(),
      });
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, activo: nextActive } : item))
      );
      showToast(
        'success',
        `Usuario "${u.nombre}" marcado como ${nextActive ? 'activo' : 'inactivo'}.`
      );
    } catch (error) {
      console.error('Error actualizando estado de usuario:', error);
      showToast('error', 'No se pudo actualizar el estado del usuario.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isAdminEmail(deleteTarget.email)) {
      showToast('error', 'No se puede eliminar la cuenta administradora principal.');
      setDeleteTarget(null);
      return;
    }

    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'usuarios', deleteTarget.id));
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      if (selectedUser?.id === deleteTarget.id) setSelectedUser(null);
      setDeleteTarget(null);
      showToast('success', 'Perfil de usuario eliminado de la base de datos.');
    } catch (error) {
      console.error('Error eliminando usuario:', error);
      showToast('error', 'No se pudo eliminar el perfil del usuario.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');

    const trimmedEmail = createForm.email.trim().toLowerCase();
    const trimmedName = createForm.nombre.trim();

    if (!trimmedName || !trimmedEmail || createForm.password.length < 6) {
      setCreateError('Completa nombre, correo y una contraseña de al menos 6 caracteres.');
      return;
    }

    setCreating(true);
    let secondaryApp: ReturnType<typeof initializeApp> | null = null;

    try {
      secondaryApp = initializeApp(firebaseConfig, `create-user-${Date.now()}`);
      const secondaryAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        trimmedEmail,
        createForm.password
      );
      await updateProfile(cred.user, { displayName: trimmedName });
      await signOut(secondaryAuth);

      await setDoc(doc(db, 'usuarios', cred.user.uid), {
        uid: cred.user.uid,
        nombre: trimmedName,
        email: trimmedEmail,
        rol: isAdminEmail(trimmedEmail) ? 'admin' : createForm.rol,
        telefono: createForm.telefono.trim(),
        direccion: createForm.direccion.trim(),
        ciudad: createForm.ciudad.trim(),
        estado: createForm.estado.trim(),
        codigoPostal: '',
        activo: true,
        notasAdmin: createForm.notasAdmin.trim(),
        fechaRegistro: new Date().toISOString(),
        preferencias: {
          idioma: 'es',
          notificacionesEmail: true,
        },
      });

      setCreateOpen(false);
      setCreateForm({
        nombre: '',
        email: '',
        password: '',
        telefono: '',
        rol: 'cliente',
        direccion: '',
        ciudad: '',
        estado: '',
        notasAdmin: '',
      });
      setShowCreatePassword(false);
      await loadData();
      showToast('success', `Usuario "${trimmedName}" creado correctamente.`);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/email-already-in-use') {
        setCreateError('Este correo electrónico ya está registrado.');
      } else if (code === 'auth/weak-password') {
        setCreateError('La contraseña debe tener al menos 6 caracteres.');
      } else if (code === 'auth/invalid-email') {
        setCreateError('El correo electrónico no tiene un formato válido.');
      } else {
        console.error('Error creando usuario:', error);
        setCreateError('No se pudo crear el usuario en la base de datos.');
      }
    } finally {
      if (secondaryApp) {
        try {
          await deleteApp(secondaryApp);
        } catch {
          // Ignorar error de limpieza
        }
      }
      setCreating(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !q ||
      u.nombre.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.ciudad.toLowerCase().includes(q) ||
      u.telefono.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || u.rol === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && u.activo) ||
      (statusFilter === 'inactive' && !u.activo);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const sortedUsers = (() => {
    if (!userSort) return filteredUsers;
    const { key, direction } = userSort;
    const dir = direction === 'asc' ? 1 : -1;
    return [...filteredUsers].sort((a, b) => {
      switch (key) {
        case 'reservas':
          return (getUserReservations(a).length - getUserReservations(b).length) * dir;
        case 'fechaRegistro': {
          const tA = parseFirestoreDate(a.fechaRegistro)?.getTime() || 0;
          const tB = parseFirestoreDate(b.fechaRegistro)?.getTime() || 0;
          return (tA - tB) * dir;
        }
        case 'activo':
          return (Number(a.activo) - Number(b.activo)) * dir;
        case 'ubicacion': {
          const uA = [a.ciudad, a.estado].filter(Boolean).join(', ');
          const uB = [b.ciudad, b.estado].filter(Boolean).join(', ');
          return uA.localeCompare(uB, 'es', { sensitivity: 'base' }) * dir;
        }
        case 'rol':
          return a.rol.localeCompare(b.rol, 'es', { sensitivity: 'base' }) * dir;
        case 'email':
          return a.email.localeCompare(b.email, 'es', { sensitivity: 'base' }) * dir;
        case 'nombre':
          return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) * dir;
      }
    });
  })();

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2.5 max-w-md ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-col lg:flex-row gap-3 flex-1 min-w-0">
          <div className="relative w-full lg:flex-1 lg:max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, correo, teléfono o ciudad..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr_auto] lg:flex items-center gap-2 lg:gap-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'cliente' | 'admin')}
              className="w-full lg:w-auto min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
            >
              <option value="all">Todos los roles</option>
              <option value="cliente">Clientes</option>
              <option value="admin">Administradores</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              className="w-full lg:w-auto min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
            >
              <option value="all">Cualquier estado</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>

            <button
              onClick={handleReload}
              className="lg:hidden p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
              title="Actualizar usuarios"
              aria-label="Actualizar usuarios"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto">
          <button
            onClick={handleReload}
            className="hidden lg:inline-flex p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
            title="Actualizar usuarios"
            aria-label="Actualizar usuarios"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setCreateError('');
              setCreateOpen(true);
            }}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 bg-[#db5576] hover:bg-[#c24a68] text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Usuario
          </button>
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 text-gray-400 text-sm">
          No se encontraron usuarios registrados con esos filtros.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100 text-xs font-bold uppercase tracking-wider text-gray-500">
                  <SortableHeader
                    label="Usuario"
                    sortKey="nombre"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Correo"
                    sortKey="email"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Rol"
                    sortKey="rol"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Ubicación"
                    sortKey="ubicacion"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Reservas"
                    sortKey="reservas"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Registro"
                    sortKey="fechaRegistro"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <SortableHeader
                    label="Estado"
                    sortKey="activo"
                    sortConfig={userSort}
                    onSort={(key) => setUserSort((prev) => toggleSort(prev, key))}
                  />
                  <th className="py-3 px-4 font-bold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {sortedUsers.map((u) => {
                  const userReservas = getUserReservations(u);
                  const isPrimaryAdmin = isAdminEmail(u.email);

                  return (
                    <tr key={u.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#003853] text-white flex items-center justify-center font-bold text-sm uppercase shrink-0">
                            {(u.nombre || u.email || 'U').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#003853] truncate">{u.nombre}</p>
                            {u.telefono && (
                              <p className="text-[11px] text-[#4882a1]">{u.telefono}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600 whitespace-nowrap">
                        {u.email || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                            u.rol === 'admin'
                              ? 'bg-[#db5576]/10 text-[#db5576] border-[#db5576]/20'
                              : 'bg-blue-50 text-[#003853] border-blue-100'
                          }`}
                        >
                          {u.rol === 'admin' ? 'Admin' : 'Cliente'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {[u.ciudad, u.estado].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#003853]">
                          <Car className="w-3.5 h-3.5 text-[#4882a1]" />
                          {userReservas.length}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDateShort(u.fechaRegistro)}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggleActive(u)}
                          disabled={isPrimaryAdmin}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border transition-colors ${
                            u.activo
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-gray-100 text-gray-500 border-gray-200'
                          } ${isPrimaryAdmin ? 'cursor-default opacity-80' : 'cursor-pointer hover:opacity-80'}`}
                        >
                          {u.activo ? 'Activo' : 'Inactivo'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openUserModal(u)}
                            className="p-2 rounded-lg text-[#003853] hover:bg-gray-100 transition-colors cursor-pointer"
                            title="Ver / Editar usuario"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {!isPrimaryAdmin && (
                            <button
                              onClick={() => setDeleteTarget(u)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Eliminar perfil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Detail & Edit Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#db5576]">
                  Perfil de Usuario
                </p>
                <h3 className="text-lg font-bold mt-0.5">{selectedUser.nombre}</h3>
                <p className="text-xs text-blue-100/80 flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5" />
                  {selectedUser.email}
                </p>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveUser}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.nombre}
                    onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={editForm.telefono}
                    onChange={(e) => setEditForm({ ...editForm, telefono: e.target.value })}
                    placeholder="+504 ..."
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Dirección
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={editForm.direccion}
                      onChange={(e) => setEditForm({ ...editForm, direccion: e.target.value })}
                      className="w-full pl-9 pr-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={editForm.ciudad}
                    onChange={(e) => setEditForm({ ...editForm, ciudad: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Departamento / Estado
                  </label>
                  <input
                    type="text"
                    value={editForm.estado}
                    onChange={(e) => setEditForm({ ...editForm, estado: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Código Postal
                  </label>
                  <input
                    type="text"
                    value={editForm.codigoPostal}
                    onChange={(e) => setEditForm({ ...editForm, codigoPostal: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 p-2.5 w-full rounded-xl bg-gray-50 border border-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAdminEmail(selectedUser.email) ? true : editForm.activo}
                      disabled={isAdminEmail(selectedUser.email)}
                      onChange={(e) => setEditForm({ ...editForm, activo: e.target.checked })}
                      className="accent-[#db5576] w-4 h-4"
                    />
                    <span className="text-xs font-bold text-[#003853]">Cuenta Activa</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Notas internas
                </label>
                <textarea
                  rows={2}
                  value={editForm.notasAdmin}
                  onChange={(e) => setEditForm({ ...editForm, notasAdmin: e.target.value })}
                  placeholder="Cliente frecuente, observaciones..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              {/* User Reservations History */}
              <div className="pt-4 border-t border-gray-100 space-y-2.5">
                <p className="text-[10px] font-black text-[#003853] uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#4882a1]" />
                  Historial de Reservaciones ({getUserReservations(selectedUser).length})
                </p>
                {getUserReservations(selectedUser).length === 0 ? (
                  <p className="text-xs text-gray-400 bg-gray-50 rounded-xl p-3 border border-gray-100">
                    Este usuario aún no tiene reservaciones registradas.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {getUserReservations(selectedUser).map((res) => (
                      <div
                        key={res.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#003853] uppercase">{res.nombreAuto}</p>
                          <p className="text-gray-400">
                            {res.fechaInicio} → {res.fechaFin}
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${getStatusBadgeClasses(
                              res.estado
                            )}`}
                          >
                            {res.estado}
                          </span>
                          <p className="font-bold text-[#003853] mt-1">
                            {formatCurrency(res.total)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#003853] hover:bg-[#002a3f] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold uppercase">Crear Nuevo Usuario</h3>
                <p className="text-blue-100/80 text-xs">
                  Registra una nueva cuenta de cliente en la base de datos
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {createError && (
                <div className="bg-rose-50 text-rose-700 text-xs p-3 rounded-xl border border-rose-200 font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.nombre}
                  onChange={(e) => setCreateForm({ ...createForm, nombre: e.target.value })}
                  placeholder="Ej: María Fernanda López"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Correo Electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Contraseña * (mínimo 6 caracteres)
                </label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="••••••••"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#db5576] cursor-pointer"
                    aria-label={showCreatePassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showCreatePassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={createForm.telefono}
                    onChange={(e) => setCreateForm({ ...createForm, telefono: e.target.value })}
                    placeholder="+504 ..."
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Rol
                  </label>
                  <select
                    value={createForm.rol}
                    onChange={(e) => setCreateForm({ ...createForm, rol: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  >
                    <option value="cliente">Cliente</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={createForm.ciudad}
                    onChange={(e) => setCreateForm({ ...createForm, ciudad: e.target.value })}
                    placeholder="San Pedro Sula"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Departamento
                  </label>
                  <input
                    type="text"
                    value={createForm.estado}
                    onChange={(e) => setCreateForm({ ...createForm, estado: e.target.value })}
                    placeholder="Cortés"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Dirección (Opcional)
                </label>
                <input
                  type="text"
                  value={createForm.direccion}
                  onChange={(e) => setCreateForm({ ...createForm, direccion: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Notas internas (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={createForm.notasAdmin}
                  onChange={(e) => setCreateForm({ ...createForm, notasAdmin: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-6 py-2.5 rounded-xl bg-[#db5576] hover:bg-[#c24a68] text-white text-xs font-bold uppercase tracking-wider shadow-md cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Creando...' : 'Crear Usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-[#003853]">Eliminar perfil de usuario</h3>
            <p className="text-sm text-gray-600">
              ¿Deseas eliminar el perfil de{' '}
              <span className="font-bold text-[#003853]">{deleteTarget.nombre}</span> ({deleteTarget.email}) de la base de datos?
            </p>
            <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl border border-gray-100">
              Nota: Esto elimina los datos del perfil en la base de datos. Para revocar también las credenciales de inicio de sesión, elimínalo desde la consola de autenticación de la base de datos.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
