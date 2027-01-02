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
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';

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
  nombreAuto?: string;
  autoYear?: string;
  autoColor?: string;
  dias?: number;
  total?: number;
  metodoRegistro?: string;
  licenseImgUrl?: string;
  idImgUrl?: string;
  selfieImgUrl?: string;
  signatureImgUrl?: string;
  status: string;
  createdAt?: unknown;
  notasAdmin?: string;
}

type SolicitudSortKey =
  | 'vehiculo'
  | 'cliente'
  | 'email'
  | 'phone'
  | 'pickupDate'
  | 'returnDate'
  | 'total'
  | 'status';

export default function AdminSolicitudesPage() {
  const [loading, setLoading] = useState(true);
  const [solicitudes, setSolicitudes] = useState<RentalRequest[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [sortConfig, setSortConfig] = useState<SortConfig<SolicitudSortKey> | null>(null);

  const [selectedRental, setSelectedRental] = useState<RentalRequest | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newSolicitud, setNewSolicitud] = useState({
    vehicleId: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    pickupDate: '',
    returnDate: '',
    status: 'Aprobada',
    notasAdmin: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const loadData = useCallback(async () => {
    const [rentalsRes, vehiclesRes] = await Promise.allSettled([
      getDocs(collection(db, 'rentals')),
      fetchVehicles(),
    ]);

    if (rentalsRes.status === 'fulfilled') {
      const list: RentalRequest[] = rentalsRes.value.docs.map((d) => {
        const data = d.data();
        const rawStatus = String(data.status || 'Pendiente');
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
          pickupDate: typeof data.pickupDate === 'string' ? data.pickupDate : '',
          pickupTime: typeof data.pickupTime === 'string' ? data.pickupTime : '',
          returnDate: typeof data.returnDate === 'string' ? data.returnDate : '',
          returnTime: typeof data.returnTime === 'string' ? data.returnTime : '',
          vehicleType: typeof data.vehicleType === 'string' ? data.vehicleType : 'Vehículo',
          nombreAuto: typeof data.nombreAuto === 'string' ? data.nombreAuto : '',
          autoYear: typeof data.autoYear === 'string' ? data.autoYear : '',
          autoColor: typeof data.autoColor === 'string' ? data.autoColor : '',
          dias: typeof data.dias === 'number' ? data.dias : Number(data.dias || 0),
          total: typeof data.total === 'number' ? data.total : Number(data.total || 0),
          metodoRegistro: typeof data.metodoRegistro === 'string' ? data.metodoRegistro : '',
          licenseImgUrl: typeof data.licenseImgUrl === 'string' ? data.licenseImgUrl : '',
          idImgUrl: typeof data.idImgUrl === 'string' ? data.idImgUrl : '',
          selfieImgUrl: typeof data.selfieImgUrl === 'string' ? data.selfieImgUrl : '',
          signatureImgUrl: typeof data.signatureImgUrl === 'string' ? data.signatureImgUrl : '',
          status: rawStatus.toLowerCase() === 'confirmada' ? 'Aprobada' : rawStatus,
          createdAt: data.createdAt,
          notasAdmin: typeof data.notasAdmin === 'string' ? data.notasAdmin : '',
        };
      });

      list.sort((a, b) => {
        const tA = parseFirestoreDate(a.createdAt)?.getTime() || 0;
        const tB = parseFirestoreDate(b.createdAt)?.getTime() || 0;
        return tB - tA;
      });
      setSolicitudes(list);
    } else {
      showToast('error', 'No se pudieron cargar las solicitudes desde la base de datos.');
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

  const handleUpdateStatus = async (id: string, nextStatus: string) => {
    try {
      await updateDoc(doc(db, 'rentals', id), { status: nextStatus });
      setSolicitudes((prev) =>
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

  const handleSaveNotes = async (id: string) => {
    setSavingNotes(true);
    try {
      await updateDoc(doc(db, 'rentals', id), { notasAdmin: adminNotesDraft });
      setSolicitudes((prev) =>
        prev.map((r) => (r.id === id ? { ...r, notasAdmin: adminNotesDraft } : r))
      );
      setSelectedRental((prev) => (prev ? { ...prev, notasAdmin: adminNotesDraft } : null));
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
      await deleteDoc(doc(db, 'rentals', deleteTarget.id));
      setSolicitudes((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (selectedRental?.id === deleteTarget.id) setSelectedRental(null);
      setDeleteTarget(null);
      showToast('success', 'Solicitud eliminada correctamente.');
    } catch (error) {
      console.error('Error eliminando solicitud:', error);
      showToast('error', 'No se pudo eliminar la solicitud.');
    } finally {
      setDeleting(false);
    }
  };

  // Cálculo para nueva solicitud manual
  const selectedNewVehicle = vehicles.find((v) => v.id === newSolicitud.vehicleId);
  const manualDays = (() => {
    if (!newSolicitud.pickupDate || !newSolicitud.returnDate) return 0;
    const start = new Date(newSolicitud.pickupDate);
    const end = new Date(newSolicitud.returnDate);
    const diff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  })();
  const manualTotal = selectedNewVehicle
    ? manualDays * parseFloat(selectedNewVehicle.price.replace(/,/g, '') || '0')
    : 0;

  const handleCreateManualSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNewVehicle || manualDays <= 0) {
      showToast('error', 'Selecciona un vehículo y un rango de fechas válido.');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        autoId: String(selectedNewVehicle.legacyId ?? selectedNewVehicle.id),
        nombreAuto: selectedNewVehicle.name,
        vehicleType: selectedNewVehicle.type,
        autoYear: String(selectedNewVehicle.year),
        autoColor: selectedNewVehicle.color,
        firstName: newSolicitud.firstName.trim(),
        lastName: newSolicitud.lastName.trim(),
        email: newSolicitud.email.trim(),
        phone: newSolicitud.phone.trim(),
        pickupDate: newSolicitud.pickupDate,
        pickupTime: '',
        returnDate: newSolicitud.returnDate,
        returnTime: '',
        dias: manualDays,
        total: manualTotal,
        status: newSolicitud.status,
        metodoRegistro: 'Manual (Admin)',
        notasAdmin: newSolicitud.notasAdmin.trim(),
        createdAt: new Date().toISOString(),
      };
      await addDoc(collection(db, 'rentals'), payload);
      setCreateOpen(false);
      setNewSolicitud({
        vehicleId: '',
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        pickupDate: '',
        returnDate: '',
        status: 'Aprobada',
        notasAdmin: '',
      });
      await loadData();
      showToast('success', 'Solicitud creada correctamente.');
    } catch (error) {
      console.error('Error creando solicitud:', error);
      showToast('error', 'No se pudo crear la solicitud en la base de datos.');
    } finally {
      setCreating(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredSolicitudes = solicitudes.filter((r) => {
    const matchesSearch =
      !q ||
      `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.phone.toLowerCase().includes(q) ||
      (r.nombreAuto || '').toLowerCase().includes(q) ||
      (r.vehicleType || '').toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'Todas' || r.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const sortedSolicitudes = (() => {
    if (!sortConfig) return filteredSolicitudes;
    const { key, direction } = sortConfig;
    const dir = direction === 'asc' ? 1 : -1;
    return [...filteredSolicitudes].sort((a, b) => {
      if (key === 'total') return ((a.total || 0) - (b.total || 0)) * dir;
      const getVal = (r: RentalRequest) => {
        switch (key) {
          case 'vehiculo':
            return r.nombreAuto || r.vehicleType || '';
          case 'cliente':
            return `${r.firstName} ${r.lastName}`.trim();
          case 'email':
            return r.email;
          case 'phone':
            return r.phone;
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

      {/* Toolbar */}
      <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-col lg:flex-row gap-3 flex-1 min-w-0">
          <div className="relative w-full lg:flex-1 lg:max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cliente, correo, teléfono o vehículo..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
            />
          </div>

          <div className="grid grid-cols-[1fr_auto] lg:flex items-center gap-2 lg:gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full lg:w-auto min-w-0 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
            >
              <option value="Todas">Todos los estados</option>
              {RESERVATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <button
              onClick={handleReload}
              className="lg:hidden p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
              title="Actualizar solicitudes"
              aria-label="Actualizar solicitudes"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto">
          <button
            onClick={handleReload}
            className="hidden lg:inline-flex p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
            title="Actualizar solicitudes"
            aria-label="Actualizar solicitudes"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              if (!newSolicitud.vehicleId && vehicles.length > 0) {
                setNewSolicitud((prev) => ({ ...prev, vehicleId: vehicles[0].id }));
              }
              setCreateOpen(true);
            }}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 bg-[#db5576] hover:bg-[#c24a68] text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva Solicitud
          </button>
        </div>
      </div>

      {/* Unified Solicitudes Table */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {sortedSolicitudes.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-sm">
              No se encontraron solicitudes con los criterios seleccionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <SortableHeader
                      label="Vehículo"
                      sortKey="vehiculo"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Cliente"
                      sortKey="cliente"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Correo"
                      sortKey="email"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Teléfono"
                      sortKey="phone"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Recogida"
                      sortKey="pickupDate"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Fecha Entrega"
                      sortKey="returnDate"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Total"
                      sortKey="total"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <SortableHeader
                      label="Estado"
                      sortKey="status"
                      sortConfig={sortConfig}
                      onSort={(key) => setSortConfig((prev) => toggleSort(prev, key))}
                    />
                    <th className="py-3 px-4 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs font-normal text-gray-700">
                  {sortedSolicitudes.map((req) => (
                    <tr key={req.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="uppercase">{req.nombreAuto || req.vehicleType}</p>
                      </td>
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
                        <p>{[req.pickupDate, req.pickupTime].filter(Boolean).join(' ') || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p>{[req.returnDate, req.returnTime].filter(Boolean).join(' ') || '—'}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {req.total ? formatCurrency(req.total) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={req.status}
                          onChange={(e) => handleUpdateStatus(req.id, e.target.value)}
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
                                id: req.id,
                                label: `${req.nombreAuto || req.vehicleType} (${req.firstName} ${req.lastName})`,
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

      {/* Detail Modal */}
      {selectedRental && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#db5576]">
                  Detalle de Solicitud
                </p>
                <h3 className="text-lg font-bold mt-0.5">
                  {`${selectedRental.firstName} ${selectedRental.lastName}`.trim() || 'Cliente'}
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
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">
                    Correo / Teléfono
                  </span>
                  <a
                    href={`mailto:${selectedRental.email}`}
                    className="font-semibold text-[#003853] hover:underline flex items-center gap-1 break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0 text-[#4882a1]" />
                    {selectedRental.email || '—'}
                  </a>
                  <a
                    href={`tel:${selectedRental.phone}`}
                    className="text-[#4882a1] font-medium hover:underline flex items-center gap-1 mt-0.5"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    {selectedRental.phone || '—'}
                  </a>
                </div>

                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">
                    Vehículo Solicitado
                  </span>
                  <span className="font-bold text-[#003853] uppercase block">
                    {selectedRental.nombreAuto || selectedRental.vehicleType}
                  </span>
                  {selectedRental.nombreAuto &&
                    selectedRental.vehicleType &&
                    selectedRental.nombreAuto !== selectedRental.vehicleType && (
                      <span className="text-gray-500 block">{selectedRental.vehicleType}</span>
                    )}
                  {selectedRental.total ? (
                    <span className="font-black text-[#db5576] block mt-0.5">
                      Total: {formatCurrency(selectedRental.total)}
                      {selectedRental.dias ? ` (${selectedRental.dias} d)` : ''}
                    </span>
                  ) : null}
                </div>

                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">
                    Fecha Recogida
                  </span>
                  <span className="font-semibold text-gray-700 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#4882a1]" />
                    {[selectedRental.pickupDate, selectedRental.pickupTime]
                      .filter(Boolean)
                      .join(' ') || '—'}
                  </span>
                </div>

                <div>
                  <span className="text-gray-400 uppercase font-bold block text-[10px]">
                    Fecha Entrega
                  </span>
                  <span className="font-semibold text-gray-700 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#4882a1]" />
                    {[selectedRental.returnDate, selectedRental.returnTime]
                      .filter(Boolean)
                      .join(' ') || '—'}
                  </span>
                </div>

                {(selectedRental.idNumber || selectedRental.licenseNumber) && (
                  <div>
                    <span className="text-gray-400 uppercase font-bold block text-[10px]">
                      Identidad / Licencia
                    </span>
                    <span className="font-semibold text-gray-700 block">
                      ID: {selectedRental.idNumber || '—'}
                    </span>
                    <span className="text-gray-500">
                      Lic: {selectedRental.licenseNumber || '—'}
                      {selectedRental.licenseExpiry
                        ? ` (Vence: ${selectedRental.licenseExpiry})`
                        : ''}
                    </span>
                  </div>
                )}

                {(selectedRental.workCompany || selectedRental.city || selectedRental.country) && (
                  <div>
                    <span className="text-gray-400 uppercase font-bold block text-[10px]">
                      Trabajo / Ubicación
                    </span>
                    <span className="font-semibold text-gray-700 block">
                      {selectedRental.workCompany || '—'}{' '}
                      {selectedRental.workPosition ? `(${selectedRental.workPosition})` : ''}
                    </span>
                    <span className="text-gray-500">
                      {[selectedRental.city, selectedRental.country].filter(Boolean).join(', ') ||
                        '—'}
                    </span>
                  </div>
                )}
              </div>

              {/* Status selector */}
              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1.5 tracking-wider">
                  Cambiar Estado
                </label>
                <select
                  value={selectedRental.status}
                  onChange={(e) => handleUpdateStatus(selectedRental.id, e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-[#003853] outline-none focus:border-[#db5576]"
                >
                  {RESERVATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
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
                  placeholder="Detalles de entrega, depósito, número de vuelo..."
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
                  onClick={() => handleSaveNotes(selectedRental.id)}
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

      {/* Create Manual Solicitud Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold uppercase">Nueva Solicitud Manual</h3>
                <p className="text-blue-100/80 text-xs">
                  Para solicitudes recibidas por WhatsApp, teléfono o en oficina
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManualSolicitud} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Vehículo *
                </label>
                <select
                  required
                  value={newSolicitud.vehicleId}
                  onChange={(e) => setNewSolicitud({ ...newSolicitud, vehicleId: e.target.value })}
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
                    value={newSolicitud.firstName}
                    onChange={(e) => setNewSolicitud({ ...newSolicitud, firstName: e.target.value })}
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
                    value={newSolicitud.lastName}
                    onChange={(e) => setNewSolicitud({ ...newSolicitud, lastName: e.target.value })}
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
                    value={newSolicitud.email}
                    onChange={(e) => setNewSolicitud({ ...newSolicitud, email: e.target.value })}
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
                    value={newSolicitud.phone}
                    onChange={(e) => setNewSolicitud({ ...newSolicitud, phone: e.target.value })}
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
                    value={newSolicitud.pickupDate}
                    onChange={(e) =>
                      setNewSolicitud({ ...newSolicitud, pickupDate: e.target.value })
                    }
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
                    min={newSolicitud.pickupDate}
                    value={newSolicitud.returnDate}
                    onChange={(e) =>
                      setNewSolicitud({ ...newSolicitud, returnDate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Estado Inicial
                </label>
                <select
                  value={newSolicitud.status}
                  onChange={(e) => setNewSolicitud({ ...newSolicitud, status: e.target.value })}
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
                  {creating ? 'Guardando...' : 'Crear Solicitud'}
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
            <h3 className="text-lg font-bold text-[#003853]">Eliminar solicitud</h3>
            <p className="text-sm text-gray-600">
              ¿Deseas eliminar permanentemente{' '}
              <span className="font-bold text-[#003853]">{deleteTarget.label}</span>? Esta acción
              no se puede deshacer.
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
