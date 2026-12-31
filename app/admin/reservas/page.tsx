'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { fetchVehicles, Vehicle } from '@/lib/vehicles';
import {
  formatCurrency,
  getStatusBadgeClasses,
  parseFirestoreDate,
  RESERVATION_STATUSES,
} from '@/lib/admin';
import SortableHeader, {
  SortConfig,
  toggleSort,
} from '@/components/admin/SortableHeader';
import {
  Search,
  RefreshCw,
  Plus,
  Eye,
  Trash2,
  X,
  Phone,
  Mail,
  Calendar,
  Car,
  FileText,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';

interface FleetReservation {
  id: string;
  autoId?: string | number;
  nombreAuto: string;
  clienteId?: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  fechaInicio: string;
  fechaFin: string;
  dias: number;
  total: number;
  estado: string;
  metodoRegistro?: string;
  fechaCreacion?: unknown;
  notasAdmin?: string;
}

interface RentalRequest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  idNumber?: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  address?: string;
  city?: string;
  country?: string;
  workCompany?: string;
  workPosition?: string;
  pickupDate?: string;
  pickupTime?: string;
  returnDate?: string;
  returnTime?: string;
  vehicleType?: string;
  licenseImgUrl?: string;
  idImgUrl?: string;
  selfieImgUrl?: string;
  signatureImgUrl?: string;
  status: string;
  createdAt?: unknown;
  notasAdmin?: string;
}

export default function AdminReservasPage() {
  const [activeTab, setActiveTab] = useState<'reservas' | 'rentals'>('reservas');
  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState<FleetReservation[]>([]);
  const [rentals, setRentals] = useState<RentalRequest[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todas');

  type ReservaSortKey =
    | 'nombreAuto'
    | 'cliente'
    | 'email'
    | 'telefono'
    | 'fechaInicio'
    | 'fechaFin'
    | 'total'
    | 'estado';
  type RentalSortKey =
    | 'solicitante'
    | 'email'
    | 'phone'
    | 'vehicleType'
    | 'pickupDate'
    | 'returnDate'
    | 'status';

  const [reservaSort, setReservaSort] = useState<SortConfig<ReservaSortKey> | null>(null);
  const [rentalSort, setRentalSort] = useState<SortConfig<RentalSortKey> | null>(null);

  const [selectedReserva, setSelectedReserva] = useState<FleetReservation | null>(null);
  const [selectedRental, setSelectedRental] = useState<RentalRequest | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newReserva, setNewReserva] = useState({
    vehicleId: '',
    nombre: '',
    apellido: '',
    email: '',
    telefono: '',
    fechaInicio: '',
    fechaFin: '',
    estado: 'Aprobada',
    notasAdmin: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<{
    collectionName: 'reservas' | 'rentals';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const loadData = useCallback(async () => {
    const [reservasRes, rentalsRes, vehiclesRes] = await Promise.allSettled([
      getDocs(collection(db, 'reservas')),
      getDocs(collection(db, 'rentals')),
      fetchVehicles(),
    ]);

    if (reservasRes.status === 'fulfilled') {
      const list: FleetReservation[] = reservasRes.value.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          autoId: data.autoId,
          nombreAuto: String(data.nombreAuto || 'Vehículo'),
          clienteId: typeof data.clienteId === 'string' ? data.clienteId : undefined,
          nombre: String(data.nombre || ''),
          apellido: String(data.apellido || ''),
          email: String(data.email || ''),
          telefono: String(data.telefono || ''),
          fechaInicio: String(data.fechaInicio || '—'),
          fechaFin: String(data.fechaFin || '—'),
          dias: Number(data.dias || 0),
          total: Number(data.total || 0),
          estado:
            String(data.estado || 'Pendiente').toLowerCase() === 'confirmada'
              ? 'Aprobada'
              : String(data.estado || 'Pendiente'),
          metodoRegistro: typeof data.metodoRegistro === 'string' ? data.metodoRegistro : 'Web',
          fechaCreacion: data.fechaCreacion,
          notasAdmin: typeof data.notasAdmin === 'string' ? data.notasAdmin : '',
        };
      });
      list.sort((a, b) => {
        const tA = parseFirestoreDate(a.fechaCreacion)?.getTime() || 0;
        const tB = parseFirestoreDate(b.fechaCreacion)?.getTime() || 0;
        return tB - tA;
      });
      setReservations(list);
    } else {
      showToast('error', 'No se pudo cargar la colección "reservas" desde la base de datos.');
    }

    if (rentalsRes.status === 'fulfilled') {
      const list: RentalRequest[] = rentalsRes.value.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          firstName: String(data.firstName || ''),
          lastName: String(data.lastName || ''),
          email: String(data.email || ''),
          phone: String(data.phone || ''),
          idNumber: typeof data.idNumber === 'string' ? data.idNumber : '',
          licenseNumber: typeof data.licenseNumber === 'string' ? data.licenseNumber : '',
          licenseExpiry: typeof data.licenseExpiry === 'string' ? data.licenseExpiry : '',
          address: typeof data.address === 'string' ? data.address : '',
          city: typeof data.city === 'string' ? data.city : '',
          country: typeof data.country === 'string' ? data.country : '',
          workCompany: typeof data.workCompany === 'string' ? data.workCompany : '',
          workPosition: typeof data.workPosition === 'string' ? data.workPosition : '',
          pickupDate: typeof data.pickupDate === 'string' ? data.pickupDate : '—',
          pickupTime: typeof data.pickupTime === 'string' ? data.pickupTime : '',
          returnDate: typeof data.returnDate === 'string' ? data.returnDate : '—',
          returnTime: typeof data.returnTime === 'string' ? data.returnTime : '',
          vehicleType: typeof data.vehicleType === 'string' ? data.vehicleType : 'Vehículo',
          licenseImgUrl: typeof data.licenseImgUrl === 'string' ? data.licenseImgUrl : '',
          idImgUrl: typeof data.idImgUrl === 'string' ? data.idImgUrl : '',
          selfieImgUrl: typeof data.selfieImgUrl === 'string' ? data.selfieImgUrl : '',
          signatureImgUrl: typeof data.signatureImgUrl === 'string' ? data.signatureImgUrl : '',
          status:
            String(data.status || 'Pendiente').toLowerCase() === 'confirmada'
              ? 'Aprobada'
              : String(data.status || 'Pendiente'),
          createdAt: data.createdAt,
          notasAdmin: typeof data.notasAdmin === 'string' ? data.notasAdmin : '',
        };
      });
      list.sort((a, b) => {
        const tA = parseFirestoreDate(a.createdAt)?.getTime() || 0;
        const tB = parseFirestoreDate(b.createdAt)?.getTime() || 0;
        return tB - tA;
      });
      setRentals(list);
    }

    if (vehiclesRes.status === 'fulfilled') {
      setVehicles(vehiclesRes.value.vehicles);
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

  const handleUpdateReservaStatus = async (id: string, nextStatus: string) => {
    try {
      await updateDoc(doc(db, 'reservas', id), { estado: nextStatus });
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, estado: nextStatus } : r))
      );
      if (selectedReserva?.id === id) {
        setSelectedReserva((prev) => (prev ? { ...prev, estado: nextStatus } : null));
      }
      showToast('success', `Estado actualizado a "${nextStatus}".`);
    } catch (error) {
      console.error('Error actualizando estado:', error);
      showToast('error', 'No se pudo actualizar el estado en la base de datos.');
    }
  };

  const handleUpdateRentalStatus = async (id: string, nextStatus: string) => {
    try {
      await updateDoc(doc(db, 'rentals', id), { status: nextStatus });
      setRentals((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))
      );
      if (selectedRental?.id === id) {
        setSelectedRental((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      showToast('success', `Solicitud actualizada a "${nextStatus}".`);
    } catch (error) {
      console.error('Error actualizando solicitud:', error);
      showToast('error', 'No se pudo actualizar la solicitud en la base de datos.');
    }
  };

  const handleSaveNotes = async (collectionName: 'reservas' | 'rentals', id: string) => {
    setSavingNotes(true);
    try {
      await updateDoc(doc(db, collectionName, id), { notasAdmin: adminNotesDraft });
      if (collectionName === 'reservas') {
        setReservations((prev) =>
          prev.map((r) => (r.id === id ? { ...r, notasAdmin: adminNotesDraft } : r))
        );
        setSelectedReserva((prev) => (prev ? { ...prev, notasAdmin: adminNotesDraft } : null));
      } else {
        setRentals((prev) =>
          prev.map((r) => (r.id === id ? { ...r, notasAdmin: adminNotesDraft } : r))
        );
        setSelectedRental((prev) => (prev ? { ...prev, notasAdmin: adminNotesDraft } : null));
      }
      showToast('success', 'Notas guardadas correctamente.');
    } catch (error) {
      console.error('Error guardando notas:', error);
      showToast('error', 'No se pudieron guardar las notas.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, deleteTarget.collectionName, deleteTarget.id));
      if (deleteTarget.collectionName === 'reservas') {
        setReservations((prev) => prev.filter((r) => r.id !== deleteTarget.id));
        if (selectedReserva?.id === deleteTarget.id) setSelectedReserva(null);
      } else {
        setRentals((prev) => prev.filter((r) => r.id !== deleteTarget.id));
        if (selectedRental?.id === deleteTarget.id) setSelectedRental(null);
      }
      setDeleteTarget(null);
      showToast('success', 'Registro eliminado correctamente.');
    } catch (error) {
      console.error('Error eliminando registro:', error);
      showToast('error', 'No se pudo eliminar el registro.');
    } finally {
      setDeleting(false);
    }
  };

  // Calculo para reserva manual
  const selectedNewVehicle = vehicles.find((v) => v.id === newReserva.vehicleId);
  const manualDays = (() => {
    if (!newReserva.fechaInicio || !newReserva.fechaFin) return 0;
    const start = new Date(newReserva.fechaInicio);
    const end = new Date(newReserva.fechaFin);
    const diff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  })();
  const manualTotal = selectedNewVehicle
    ? manualDays * parseFloat(selectedNewVehicle.price.replace(/,/g, '') || '0')
    : 0;

  const handleCreateManualReserva = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNewVehicle || manualDays <= 0) {
      showToast('error', 'Selecciona un vehículo y un rango de fechas válido.');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        autoId: selectedNewVehicle.legacyId ?? selectedNewVehicle.id,
        nombreAuto: selectedNewVehicle.name,
        clienteId: 'manual-admin',
        nombre: newReserva.nombre.trim(),
        apellido: newReserva.apellido.trim(),
        email: newReserva.email.trim(),
        telefono: newReserva.telefono.trim(),
        fechaInicio: newReserva.fechaInicio,
        fechaFin: newReserva.fechaFin,
        dias: manualDays,
        total: manualTotal,
        estado: newReserva.estado,
        metodoRegistro: 'Manual (Admin)',
        notasAdmin: newReserva.notasAdmin.trim(),
        fechaCreacion: new Date(),
      };
      await addDoc(collection(db, 'reservas'), payload);
      setCreateOpen(false);
      setNewReserva({
        vehicleId: '',
        nombre: '',
        apellido: '',
        email: '',
        telefono: '',
        fechaInicio: '',
        fechaFin: '',
        estado: 'Aprobada',
        notasAdmin: '',
      });
      await loadData();
      showToast('success', 'Reservación manual creada correctamente.');
    } catch (error) {
      console.error('Error creando reservación:', error);
      showToast('error', 'No se pudo crear la reservación en la base de datos.');
    } finally {
      setCreating(false);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredReservas = reservations.filter((r) => {
    const matchesSearch =
      !q ||
      `${r.nombre} ${r.apellido}`.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.telefono.toLowerCase().includes(q) ||
      r.nombreAuto.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'Todas' || r.estado.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const filteredRentals = rentals.filter((r) => {
    const matchesSearch =
      !q ||
      `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      (r.vehicleType || '').toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'Todas' || r.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const sortedReservas = (() => {
    if (!reservaSort) return filteredReservas;
    const { key, direction } = reservaSort;
    const dir = direction === 'asc' ? 1 : -1;
    return [...filteredReservas].sort((a, b) => {
      if (key === 'total') return (a.total - b.total) * dir;
      const getVal = (r: FleetReservation) => {
        switch (key) {
          case 'nombreAuto':
            return r.nombreAuto;
          case 'cliente':
            return `${r.nombre} ${r.apellido}`.trim();
          case 'email':
            return r.email;
          case 'telefono':
            return r.telefono;
          case 'fechaInicio':
            return r.fechaInicio;
          case 'fechaFin':
            return r.fechaFin;
          case 'estado':
            return r.estado;
        }
      };
      return getVal(a).localeCompare(getVal(b), 'es', { sensitivity: 'base' }) * dir;
    });
  })();

  const sortedRentals = (() => {
    if (!rentalSort) return filteredRentals;
    const { key, direction } = rentalSort;
    const dir = direction === 'asc' ? 1 : -1;
    return [...filteredRentals].sort((a, b) => {
      const getVal = (r: RentalRequest) => {
        switch (key) {
          case 'solicitante':
            return `${r.firstName} ${r.lastName}`.trim();
          case 'email':
            return r.email;
          case 'phone':
            return r.phone;
          case 'vehicleType':
            return r.vehicleType || '';
          case 'pickupDate':
            return `${r.pickupDate || ''} ${r.pickupTime || ''}`.trim();
          case 'returnDate':
            return `${r.returnDate || ''} ${r.returnTime || ''}`.trim();
          case 'status':
            return r.status;
        }
      };
      return getVal(a).localeCompare(getVal(b), 'es', { sensitivity: 'base' }) * dir;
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

      {/* Tabs + Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex bg-white p-1.5 rounded-2xl border border-gray-100 shadow-sm w-fit">
          <button
            onClick={() => setActiveTab('reservas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'reservas'
                ? 'bg-[#003853] text-white shadow-sm'
                : 'text-gray-500 hover:text-[#003853]'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Reservas de Flota
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] ${
                activeTab === 'reservas' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {reservations.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('rentals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'rentals'
                ? 'bg-[#003853] text-white shadow-sm'
                : 'text-gray-500 hover:text-[#003853]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Solicitudes (/rentar-auto)
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] ${
                activeTab === 'rentals' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {rentals.length}
            </span>
          </button>
        </div>

        <button
          onClick={() => {
            if (!newReserva.vehicleId && vehicles.length > 0) {
              setNewReserva((prev) => ({ ...prev, vehicleId: vehicles[0].id }));
            }
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 bg-[#db5576] hover:bg-[#c24a68] text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nueva Reservación
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, correo, teléfono o vehículo..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
          >
            <option value="Todas">Todos los estados</option>
            {RESERVATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleReload}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar
        </button>
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        </div>
      ) : activeTab === 'reservas' ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {filteredReservas.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-sm">
              No se encontraron reservaciones con los criterios seleccionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <SortableHeader
                      label="Vehículo"
                      sortKey="nombreAuto"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Cliente"
                      sortKey="cliente"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Correo"
                      sortKey="email"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Teléfono"
                      sortKey="telefono"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Recogida"
                      sortKey="fechaInicio"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Entrega"
                      sortKey="fechaFin"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Total"
                      sortKey="total"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Estado"
                      sortKey="estado"
                      sortConfig={reservaSort}
                      onSort={(key) => setReservaSort((prev) => toggleSort(prev, key))}
                    />
                    <th className="py-3 px-4 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs font-normal text-gray-700">
                  {sortedReservas.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="uppercase">{r.nombreAuto}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{`${r.nombre} ${r.apellido}`.trim() || 'Sin nombre'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{r.email || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{r.telefono || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{r.fechaInicio || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{r.fechaFin || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {formatCurrency(r.total)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={r.estado}
                          onChange={(e) => handleUpdateReservaStatus(r.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-full text-xs font-normal border outline-none cursor-pointer ${getStatusBadgeClasses(
                            r.estado
                          )}`}
                        >
                          {RESERVATION_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-gray-800">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedReserva(r);
                              setAdminNotesDraft(r.notasAdmin || '');
                            }}
                            className="p-2 rounded-lg text-[#003853] hover:bg-gray-100 transition-colors cursor-pointer"
                            title="Ver detalles"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteTarget({
                                collectionName: 'reservas',
                                id: r.id,
                                label: `${r.nombreAuto} (${r.nombre} ${r.apellido})`,
                              })
                            }
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {filteredRentals.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-sm">
              No se encontraron solicitudes de renta en la colección &quot;rentals&quot;.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <SortableHeader
                      label="Solicitante"
                      sortKey="solicitante"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Correo"
                      sortKey="email"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Teléfono"
                      sortKey="phone"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Tipo de Vehículo"
                      sortKey="vehicleType"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Recogida"
                      sortKey="pickupDate"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Entrega"
                      sortKey="returnDate"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Estado"
                      sortKey="status"
                      sortConfig={rentalSort}
                      onSort={(key) => setRentalSort((prev) => toggleSort(prev, key))}
                    />
                    <th className="py-3 px-4 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs font-normal text-gray-700">
                  {sortedRentals.map((req) => (
                    <tr key={req.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{`${req.firstName} ${req.lastName}`.trim() || 'Sin nombre'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{req.email || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{req.phone || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="uppercase">{req.vehicleType}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{[req.pickupDate, req.pickupTime].filter(Boolean).join(' ') || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{[req.returnDate, req.returnTime].filter(Boolean).join(' ') || '—'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={req.status}
                          onChange={(e) => handleUpdateRentalStatus(req.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-full text-xs font-normal border outline-none cursor-pointer ${getStatusBadgeClasses(
                            req.status
                          )}`}
                        >
                          {RESERVATION_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-gray-800">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedRental(req);
                              setAdminNotesDraft(req.notasAdmin || '');
                            }}
                            className="p-2 rounded-lg text-[#003853] hover:bg-gray-100 transition-colors cursor-pointer"
                            title="Ver expediente"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteTarget({
                                collectionName: 'rentals',
                                id: req.id,
                                label: `${req.firstName} ${req.lastName}`,
                              })
                            }
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Fleet Reservation Detail Modal */}
      {selectedReserva && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#db5576]">
                  Detalle de Reservación
                </p>
                <h3 className="text-lg font-bold uppercase mt-0.5">{selectedReserva.nombreAuto}</h3>
              </div>
              <button
                onClick={() => setSelectedReserva(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Cliente</span>
                  <span className="font-bold text-[#003853] text-sm">
                    {`${selectedReserva.nombre} ${selectedReserva.apellido}`.trim() || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Total Estimado</span>
                  <span className="font-black text-[#db5576] text-base">
                    {formatCurrency(selectedReserva.total)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Correo</span>
                  <a
                    href={`mailto:${selectedReserva.email}`}
                    className="font-semibold text-[#4882a1] hover:underline inline-flex items-center gap-1 break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    {selectedReserva.email || '—'}
                  </a>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Teléfono</span>
                  <a
                    href={`tel:${selectedReserva.telefono}`}
                    className="font-semibold text-[#003853] hover:underline inline-flex items-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    {selectedReserva.telefono || '—'}
                  </a>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Periodo</span>
                  <span className="font-semibold text-gray-700 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#4882a1]" />
                    {selectedReserva.fechaInicio} → {selectedReserva.fechaFin} ({selectedReserva.dias} d)
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Origen</span>
                  <span className="font-semibold text-gray-700">
                    {selectedReserva.metodoRegistro || 'Web'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1.5 tracking-wider">
                  Cambiar Estado
                </label>
                <select
                  value={selectedReserva.estado}
                  onChange={(e) => handleUpdateReservaStatus(selectedReserva.id, e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-[#003853] outline-none focus:border-[#db5576]"
                >
                  {RESERVATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1.5 tracking-wider">
                  Notas internas del administrador
                </label>
                <textarea
                  rows={3}
                  value={adminNotesDraft}
                  onChange={(e) => setAdminNotesDraft(e.target.value)}
                  placeholder="Detalles de entrega, depósito, número de vuelo..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  onClick={() => setSelectedReserva(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => handleSaveNotes('reservas', selectedReserva.id)}
                  disabled={savingNotes}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#003853] hover:bg-[#002a3f] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingNotes ? 'Guardando...' : 'Guardar Notas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Rental Request Detail Modal */}
      {selectedRental && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#db5576]">
                  Solicitud de Renta Completa
                </p>
                <h3 className="text-lg font-bold mt-0.5">
                  {selectedRental.firstName} {selectedRental.lastName}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRental(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Correo / Teléfono</span>
                  <span className="font-semibold text-[#003853] block">{selectedRental.email}</span>
                  <span className="text-[#4882a1] font-medium">{selectedRental.phone}</span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Vehículo Solicitado</span>
                  <span className="font-bold text-[#003853] uppercase">{selectedRental.vehicleType}</span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Recogida</span>
                  <span className="font-semibold text-gray-700">
                    {selectedRental.pickupDate} {selectedRental.pickupTime}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Entrega</span>
                  <span className="font-semibold text-gray-700">
                    {selectedRental.returnDate} {selectedRental.returnTime}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Identidad / Licencia</span>
                  <span className="font-semibold text-gray-700 block">
                    ID: {selectedRental.idNumber || '—'}
                  </span>
                  <span className="text-gray-500">
                    Lic: {selectedRental.licenseNumber || '—'} (Vence: {selectedRental.licenseExpiry || '—'})
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">Trabajo / Dirección</span>
                  <span className="font-semibold text-gray-700 block">
                    {selectedRental.workCompany || '—'} {selectedRental.workPosition ? `(${selectedRental.workPosition})` : ''}
                  </span>
                  <span className="text-gray-500">
                    {[selectedRental.city, selectedRental.country].filter(Boolean).join(', ') || '—'}
                  </span>
                </div>
              </div>

              {/* Document Images if stored */}
              {(selectedRental.licenseImgUrl ||
                selectedRental.idImgUrl ||
                selectedRental.selfieImgUrl ||
                selectedRental.signatureImgUrl) && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-[#003853] uppercase tracking-wider">
                    Documentos Adjuntos
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'Licencia', url: selectedRental.licenseImgUrl },
                      { label: 'Identidad', url: selectedRental.idImgUrl },
                      { label: 'Selfie', url: selectedRental.selfieImgUrl },
                      { label: 'Firma', url: selectedRental.signatureImgUrl },
                    ]
                      .filter((item) => Boolean(item.url))
                      .map((item) => (
                        <div
                          key={item.label}
                          className="border border-gray-200 rounded-xl p-2 bg-gray-50"
                        >
                          <p className="text-[10px] font-bold uppercase text-gray-500 mb-1.5">
                            {item.label}
                          </p>
                          <img
                            src={item.url}
                            alt={item.label}
                            className="w-full h-32 object-contain bg-white rounded-lg"
                          />
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1.5 tracking-wider">
                  Notas internas
                </label>
                <textarea
                  rows={2}
                  value={adminNotesDraft}
                  onChange={(e) => setAdminNotesDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                <button
                  onClick={() => setSelectedRental(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold uppercase text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  onClick={() => handleSaveNotes('rentals', selectedRental.id)}
                  disabled={savingNotes}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#003853] hover:bg-[#002a3f] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingNotes ? 'Guardando...' : 'Guardar Notas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Manual Reservation Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold uppercase">Nueva Reservación Manual</h3>
                <p className="text-blue-100/80 text-xs">
                  Para reservas recibidas por WhatsApp, teléfono o en oficina
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManualReserva} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Vehículo *
                </label>
                <select
                  required
                  value={newReserva.vehicleId}
                  onChange={(e) => setNewReserva({ ...newReserva, vehicleId: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                >
                  <option value="">Selecciona un vehículo...</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.year} - {v.color}) • L.{v.price}/día
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={newReserva.nombre}
                    onChange={(e) => setNewReserva({ ...newReserva, nombre: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Apellido *
                  </label>
                  <input
                    type="text"
                    required
                    value={newReserva.apellido}
                    onChange={(e) => setNewReserva({ ...newReserva, apellido: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Correo *
                  </label>
                  <input
                    type="email"
                    required
                    value={newReserva.email}
                    onChange={(e) => setNewReserva({ ...newReserva, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Teléfono *
                  </label>
                  <input
                    type="tel"
                    required
                    value={newReserva.telefono}
                    onChange={(e) => setNewReserva({ ...newReserva, telefono: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Fecha Recogida *
                  </label>
                  <input
                    type="date"
                    required
                    value={newReserva.fechaInicio}
                    onChange={(e) => setNewReserva({ ...newReserva, fechaInicio: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Fecha Entrega *
                  </label>
                  <input
                    type="date"
                    required
                    min={newReserva.fechaInicio}
                    value={newReserva.fechaFin}
                    onChange={(e) => setNewReserva({ ...newReserva, fechaFin: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Estado Inicial
                </label>
                <select
                  value={newReserva.estado}
                  onChange={(e) => setNewReserva({ ...newReserva, estado: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                >
                  {RESERVATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">
                  {manualDays > 0 ? `${manualDays} días calculados` : 'Selecciona fechas válidas'}
                </span>
                <span className="text-lg font-black text-[#003853]">
                  {formatCurrency(manualTotal)}
                </span>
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
                  disabled={creating || manualDays <= 0}
                  className="px-6 py-2.5 rounded-xl bg-[#db5576] hover:bg-[#c24a68] text-white text-xs font-bold uppercase tracking-wider shadow-md cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Guardando...' : 'Crear Reservación'}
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
            <h3 className="text-lg font-bold text-[#003853]">Eliminar registro</h3>
            <p className="text-sm text-gray-600">
              ¿Deseas eliminar permanentemente <span className="font-bold text-[#003853]">{deleteTarget.label}</span>? Esta acción no se puede deshacer.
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
