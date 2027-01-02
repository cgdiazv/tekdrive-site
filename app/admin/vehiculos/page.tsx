'use client';

import { useCallback, useEffect, useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import {
  AVAILABLE_FLEET_IMAGES,
  createVehicle,
  fetchVehicles,
  removeVehicle,
  seedDefaultVehicles,
  updateVehicle,
  Vehicle,
  VEHICLE_TYPES,
  VehicleInput,
} from '@/lib/vehicles';
import { formatCurrency } from '@/lib/admin';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Star,
  Users,
  Gauge,
  Briefcase,
  Snowflake,
  Database,
  RefreshCw,
} from 'lucide-react';

const EMPTY_FORM: VehicleInput = {
  name: '',
  price: '1500.00',
  type: 'SUV',
  passengers: 5,
  transmission: 'Automático',
  bags: 4,
  year: new Date().getFullYear(),
  color: '',
  image: '/ford-escape-blanco.webp',
  hasAC: true,
  available: true,
  featured: false,
  plate: '',
  notes: '',
};

export default function AdminVehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [fromFirestore, setFromFirestore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('Todos');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'unavailable'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<VehicleInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadVehicles = useCallback(async () => {
    const result = await fetchVehicles();
    setVehicles(result.vehicles);
    setFromFirestore(result.fromFirestore);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchVehicles().then((result) => {
      if (!active) return;
      setVehicles(result.vehicles);
      setFromFirestore(result.fromFirestore);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleReload = () => {
    setLoading(true);
    void loadVehicles();
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDefaultVehicles();
      await loadVehicles();
      showToast('success', 'Flota inicial de 9 vehículos importada a la base de datos correctamente.');
    } catch (error) {
      console.error('Error importando vehículos:', error);
      showToast(
        'error',
        'No se pudo escribir en la colección "vehiculos". Verifica los permisos de la base de datos.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const openCreateModal = () => {
    setEditingVehicle(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setForm({
      legacyId: vehicle.legacyId,
      name: vehicle.name,
      price: vehicle.price,
      type: vehicle.type,
      passengers: vehicle.passengers,
      transmission: vehicle.transmission,
      bags: vehicle.bags,
      year: vehicle.year,
      color: vehicle.color,
      image: vehicle.image,
      hasAC: vehicle.hasAC,
      available: vehicle.available,
      featured: vehicle.featured,
      plate: vehicle.plate || '',
      notes: vehicle.notes || '',
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const storageRef = ref(storage, `vehiculos/${Date.now()}-${safeName}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setForm((prev) => ({ ...prev, image: url }));
      showToast('success', 'Imagen subida correctamente.');
    } catch (error) {
      console.error('Error subiendo imagen:', error);
      showToast(
        'error',
        'No se pudo subir la imagen a la base de datos. Puedes elegir una imagen de flota o pegar una URL.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    setSaving(true);
    try {
      if (!fromFirestore) {
        await seedDefaultVehicles();
      }

      if (editingVehicle) {
        await updateVehicle(editingVehicle.id, form);
        showToast('success', `Vehículo "${form.name}" actualizado.`);
      } else {
        await createVehicle(form);
        showToast('success', `Vehículo "${form.name}" agregado a la flota.`);
      }

      setModalOpen(false);
      await loadVehicles();
    } catch (error) {
      console.error('Error guardando vehículo:', error);
      showToast(
        'error',
        'Error al guardar el vehículo en la base de datos. Revisa los permisos de la colección "vehiculos".'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (vehicle: Vehicle) => {
    try {
      if (!fromFirestore) {
        await seedDefaultVehicles();
      }
      const next = !vehicle.available;
      await updateVehicle(vehicle.id, { available: next });
      setVehicles((prev) =>
        prev.map((v) => (v.id === vehicle.id ? { ...v, available: next } : v))
      );
      setFromFirestore(true);
      showToast(
        'success',
        `${vehicle.name} marcado como ${next ? 'disponible' : 'no disponible'}.`
      );
    } catch (error) {
      console.error('Error actualizando disponibilidad:', error);
      showToast('error', 'No se pudo actualizar la disponibilidad.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (!fromFirestore) {
        await seedDefaultVehicles();
      }
      await removeVehicle(deleteTarget.id);
      setDeleteTarget(null);
      await loadVehicles();
      showToast('success', `Vehículo "${deleteTarget.name}" eliminado.`);
    } catch (error) {
      console.error('Error eliminando vehículo:', error);
      showToast('error', 'No se pudo eliminar el vehículo.');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = vehicles.filter((v) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.color.toLowerCase().includes(q) ||
      v.type.toLowerCase().includes(q) ||
      (v.plate || '').toLowerCase().includes(q);
    const matchesType = typeFilter === 'Todos' || v.type === typeFilter;
    const matchesAvail =
      availabilityFilter === 'all' ||
      (availabilityFilter === 'available' && v.available) ||
      (availabilityFilter === 'unavailable' && !v.available);
    return matchesSearch && matchesType && matchesAvail;
  });

  return (
    <div className="space-y-4">
      {/* Toast */}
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

      {/* Seed Banner if still reading static fallback */}
      {!loading && !fromFirestore && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-900">
                Flota en modo local (aún no sincronizada con la base de datos)
              </p>
              <p className="text-xs text-amber-800/80 mt-0.5">
                Importa los 9 vehículos actuales a la colección <code className="font-mono font-bold">vehiculos</code> en la base de datos para gestionarlos en tiempo real.
              </p>
            </div>
          </div>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
          >
            {seeding ? 'Importando...' : 'Importar Flota Inicial'}
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-col lg:flex-row gap-3 flex-1 min-w-0">
          <div className="relative w-full lg:flex-1 lg:max-w-sm">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por modelo, color o placa..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr_auto] lg:flex items-center gap-2 lg:gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full lg:w-auto min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
            >
              <option value="Todos">Todos los tipos</option>
              {VEHICLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as 'all' | 'available' | 'unavailable')
              }
              className="w-full lg:w-auto min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-[#003853] font-medium outline-none focus:border-[#db5576]"
            >
              <option value="all">Cualquier estado</option>
              <option value="available">Disponibles</option>
              <option value="unavailable">No disponibles</option>
            </select>

            <button
              onClick={handleReload}
              className="lg:hidden p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
              title="Recargar flota"
              aria-label="Recargar flota"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full lg:w-auto">
          <button
            onClick={handleReload}
            className="hidden lg:inline-flex p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#003853] transition-colors cursor-pointer shrink-0"
            title="Recargar flota"
            aria-label="Recargar flota"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={openCreateModal}
            className="w-full lg:w-auto inline-flex items-center justify-center gap-2 bg-[#db5576] hover:bg-[#c24a68] text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Vehículo
          </button>
        </div>
      </div>

      {/* Vehicle Grid */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <p className="text-[#003853] font-bold text-sm uppercase">
            No se encontraron vehículos
          </p>
          <p className="text-gray-400 text-xs mt-1">
            Prueba ajustando los filtros o agrega un nuevo vehículo a tu flota.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((car) => (
            <div
              key={car.id}
              className={`bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col justify-between transition-all hover:shadow-md ${
                car.available ? 'border-gray-100' : 'border-rose-200/70 opacity-85'
              }`}
            >
              <div>
                {/* Image & Badges */}
                <div className="relative bg-gray-50/80 h-44 flex items-center justify-center p-4 border-b border-gray-100">
                  <img
                    src={car.image}
                    alt={car.name}
                    className="max-h-full max-w-full object-contain"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-[#003853] text-white">
                      {car.type}
                    </span>
                    {car.featured && (
                      <span
                        title="Destacado en página principal"
                        className="p-1 rounded-full bg-amber-400 text-white shadow-sm"
                      >
                        <Star className="w-3 h-3 fill-current" />
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleToggleAvailability(car)}
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-black uppercase border cursor-pointer transition-colors ${
                      car.available
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    {car.available ? 'Disponible' : 'No disponible'}
                  </button>
                </div>

                {/* Details */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-black text-[#003853] uppercase text-base leading-tight">
                        {car.name}
                      </h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {car.year} • {car.color || 'Sin color'}
                        {car.plate ? ` • Placa: ${car.plate}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[#db5576] font-black text-base">
                        {formatCurrency(car.price)}
                      </p>
                      <p className="text-[10px] text-gray-400 uppercase font-bold">por día</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gray-50 text-xs text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#4882a1]" />
                      {car.passengers} pasajeros
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-[#4882a1]" />
                      {car.transmission}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-[#4882a1]" />
                      {car.bags} maletas
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Snowflake className="w-3.5 h-3.5 text-[#4882a1]" />
                      {car.hasAC ? 'Con A/C' : 'Sin A/C'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="px-5 py-3.5 bg-gray-50/70 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  onClick={() => openEditModal(car)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#003853] text-[#003853] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  onClick={() => setDeleteTarget(car)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-[#003853] px-6 py-5 text-white flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold uppercase tracking-tight">
                  {editingVehicle ? 'Editar Vehículo' : 'Agregar Nuevo Vehículo'}
                </h2>
                <p className="text-blue-100/80 text-xs">
                  Los cambios se sincronizan con la flota del sitio público
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Nombre / Modelo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ej: FORD ESCAPE"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Tipo *
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Precio por Día (L.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Año *
                  </label>
                  <input
                    type="number"
                    min="1990"
                    max="2035"
                    required
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Color *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Ej: Blanco, Negro, Plateado"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Transmisión
                  </label>
                  <select
                    value={form.transmission}
                    onChange={(e) => setForm({ ...form, transmission: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  >
                    <option value="Automático">Automático</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Placa (Opcional)
                  </label>
                  <input
                    type="text"
                    value={form.plate || ''}
                    onChange={(e) => setForm({ ...form, plate: e.target.value })}
                    placeholder="Ej: HAA 1234"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Pasajeros
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={form.passengers}
                    onChange={(e) => setForm({ ...form, passengers: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                    Maletas
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="12"
                    value={form.bags}
                    onChange={(e) => setForm({ ...form, bags: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                  />
                </div>
              </div>

              {/* Image Picker & Upload */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <label className="block text-[10px] font-black text-[#003853] uppercase tracking-wider">
                  Imagen del Vehículo
                </label>

                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-gray-50 border border-gray-100">
                  <div className="w-32 h-24 bg-white rounded-xl border border-gray-200 flex items-center justify-center p-2 shrink-0">
                    {form.image ? (
                      <img
                        src={form.image}
                        alt="Vista previa"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-gray-400">Sin imagen</span>
                    )}
                  </div>
                  <div className="flex-1 w-full space-y-2.5">
                    <input
                      type="text"
                      value={form.image}
                      onChange={(e) => setForm({ ...form, image: e.target.value })}
                      placeholder="/ford-escape-blanco.webp o https://..."
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-[#db5576]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003853] hover:bg-[#002a3f] text-white text-xs font-bold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingImage ? 'Subiendo...' : 'Subir foto'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploadingImage}
                          className="hidden"
                        />
                      </label>
                      <select
                        value={
                          AVAILABLE_FLEET_IMAGES.some((i) => i.path === form.image)
                            ? form.image
                            : ''
                        }
                        onChange={(e) => {
                          if (e.target.value) setForm({ ...form, image: e.target.value });
                        }}
                        className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-[#003853] font-medium outline-none"
                      >
                        <option value="">Elegir foto de galería...</option>
                        {AVAILABLE_FLEET_IMAGES.map((img) => (
                          <option key={img.path} value={img.path}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hasAC}
                    onChange={(e) => setForm({ ...form, hasAC: e.target.checked })}
                    className="accent-[#db5576] w-4 h-4"
                  />
                  <span className="text-xs font-bold text-[#003853]">Aire Acondicionado</span>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={(e) => setForm({ ...form, available: e.target.checked })}
                    className="accent-[#db5576] w-4 h-4"
                  />
                  <span className="text-xs font-bold text-[#003853]">Disponible</span>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#db5576] w-4 h-4"
                  />
                  <span className="text-xs font-bold text-[#003853]">Destacado en Inicio</span>
                </label>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[10px] font-black text-[#003853] uppercase mb-1 tracking-wider">
                  Notas internas (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Mantenimiento, kilometraje, observaciones..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#db5576]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-gray-500 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-6 py-2.5 rounded-xl bg-[#db5576] hover:bg-[#c24a68] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? 'Guardando...'
                    : editingVehicle
                    ? 'Guardar Cambios'
                    : 'Crear Vehículo'}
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
            <h3 className="text-lg font-bold text-[#003853]">Eliminar vehículo</h3>
            <p className="text-sm text-gray-600">
              ¿Estás seguro de que deseas eliminar{' '}
              <span className="font-bold text-[#003853]">{deleteTarget.name}</span> ({deleteTarget.year}) de la flota? Esta acción no se puede deshacer.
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
