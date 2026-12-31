'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { fetchVehicles, Vehicle } from '@/lib/vehicles';
import {
  formatCurrency,
  formatDateShort,
  getStatusBadgeClasses,
  parseFirestoreDate,
} from '@/lib/admin';
import {
  Car,
  CalendarCheck,
  Users,
  DollarSign,
  ArrowRight,
  Clock,
  AlertTriangle,
  Plus,
  RefreshCw,
  FileText,
} from 'lucide-react';

interface RecentReservation {
  id: string;
  nombreAuto: string;
  nombre: string;
  apellido: string;
  email: string;
  fechaInicio: string;
  fechaFin: string;
  dias: number;
  total: number;
  estado: string;
  fechaCreacion?: unknown;
}

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesFromFirestore, setVehiclesFromFirestore] = useState(false);
  const [reservations, setReservations] = useState<RecentReservation[]>([]);
  const [rentalsCount, setRentalsCount] = useState(0);
  const [pendingRentalsCount, setPendingRentalsCount] = useState(0);
  const [usersCount, setUsersCount] = useState(0);

  const loadDashboard = useCallback(async () => {
    const loadWarnings: string[] = [];

    const [vehiclesRes, reservasRes, rentalsRes, usuariosRes] = await Promise.allSettled([
      fetchVehicles(),
      getDocs(collection(db, 'reservas')),
      getDocs(collection(db, 'rentals')),
      getDocs(collection(db, 'usuarios')),
    ]);

    if (vehiclesRes.status === 'fulfilled') {
      setVehicles(vehiclesRes.value.vehicles);
      setVehiclesFromFirestore(vehiclesRes.value.fromFirestore);
    }

    if (reservasRes.status === 'fulfilled') {
      const list = reservasRes.value.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nombreAuto: String(data.nombreAuto || 'Vehículo'),
          nombre: String(data.nombre || ''),
          apellido: String(data.apellido || ''),
          email: String(data.email || ''),
          fechaInicio: String(data.fechaInicio || '—'),
          fechaFin: String(data.fechaFin || '—'),
          dias: Number(data.dias || 0),
          total: Number(data.total || 0),
          estado: String(data.estado || 'Pendiente'),
          fechaCreacion: data.fechaCreacion,
        };
      });

      list.sort((a, b) => {
        const dA = parseFirestoreDate(a.fechaCreacion)?.getTime() || 0;
        const dB = parseFirestoreDate(b.fechaCreacion)?.getTime() || 0;
        return dB - dA;
      });
      setReservations(list);
    } else {
      loadWarnings.push('No se pudo leer la colección "reservas" desde la base de datos.');
    }

    if (rentalsRes.status === 'fulfilled') {
      const docs = rentalsRes.value.docs;
      setRentalsCount(docs.length);
      setPendingRentalsCount(
        docs.filter((d) => String(d.data().status || 'Pendiente').toLowerCase() === 'pendiente').length
      );
    } else {
      loadWarnings.push('No se pudo leer la colección "rentals" desde la base de datos.');
    }

    if (usuariosRes.status === 'fulfilled') {
      setUsersCount(usuariosRes.value.docs.length);
    } else {
      loadWarnings.push('No se pudo leer la colección "usuarios" desde la base de datos.');
    }

    setWarnings(loadWarnings);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadDashboard();
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const handleRefresh = () => {
    setRefreshing(true);
    void loadDashboard();
  };

  const availableVehicles = vehicles.filter((v) => v.available).length;
  const pendingReservations = reservations.filter(
    (r) => r.estado.toLowerCase() === 'pendiente'
  ).length;
  const estimatedRevenue = reservations
    .filter((r) =>
      ['aprobada', 'confirmada', 'en curso', 'completada'].includes(r.estado.toLowerCase())
    )
    .reduce((acc, r) => acc + (Number(r.total) || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-[#003853] rounded-2xl p-5 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-[#db5576] text-[10px] font-black uppercase tracking-[0.25em] mb-2">
            Panel de Control General
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Bienvenido al Portal Tekdrive
          </h2>
          <p className="text-blue-100/80 text-sm mt-1">
            Administra tu flota de vehículos, reservaciones de clientes y cuentas registradas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <Link
            href="/admin/vehiculos"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#db5576] hover:bg-[#c24a68] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-md"
          >
            <Plus className="w-4 h-4" />
            Gestionar Flota
          </Link>
        </div>
      </div>

      {/* Warnings if Firestore rules restrict any collection */}
      {warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800 space-y-1">
            <p className="font-bold uppercase tracking-wider">Aviso de permisos de la base de datos</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <p className="text-amber-700/90 pt-1">
              Asegúrate de que las reglas de la base de datos permitan lectura y escritura al correo administrador.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/admin/vehiculos"
          className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-11 h-11 rounded-xl bg-[#003853]/10 text-[#003853] flex items-center justify-center">
              <Car className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
              {availableVehicles} disponibles
            </span>
          </div>
          <p className="text-3xl font-black text-[#003853]">{vehicles.length}</p>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mt-1 flex items-center justify-between">
            Vehículos en Flota
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#db5576]" />
          </p>
        </Link>

        <Link
          href="/admin/reservas"
          className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-11 h-11 rounded-xl bg-[#db5576]/10 text-[#db5576] flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
              {pendingReservations + pendingRentalsCount} pendientes
            </span>
          </div>
          <p className="text-3xl font-black text-[#003853]">
            {reservations.length + rentalsCount}
          </p>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mt-1 flex items-center justify-between">
            Reservas y Solicitudes
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#db5576]" />
          </p>
        </Link>

        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
              Aprobadas
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#003853] truncate">
            {formatCurrency(estimatedRevenue)}
          </p>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mt-1">
            Ingresos Aprobados
          </p>
        </div>

        <Link
          href="/admin/usuarios"
          className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-11 h-11 rounded-xl bg-[#4882a1]/15 text-[#4882a1] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-blue-50 text-[#003853]">
              Cuentas
            </span>
          </div>
          <p className="text-3xl font-black text-[#003853]">{usersCount}</p>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mt-1 flex items-center justify-between">
            Usuarios Registrados
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[#db5576]" />
          </p>
        </Link>
      </div>

      {/* Main Grid: Recent Reservations + Quick Fleet Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Reservations */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-[#003853]">
                Reservaciones Recientes
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Últimas reservas registradas desde el catálogo de autos
              </p>
            </div>
            <Link
              href="/admin/reservas"
              className="text-xs font-bold text-[#db5576] hover:underline inline-flex items-center gap-1"
            >
              Ver todas <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {reservations.length === 0 ? (
            <div className="p-10 text-center text-gray-400 text-sm">
              Aún no hay reservaciones registradas en la base de datos.
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {reservations.slice(0, 6).map((res) => (
                <div
                  key={res.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#003853] uppercase truncate">
                      {res.nombreAuto}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {`${res.nombre} ${res.apellido}`.trim() || res.email || 'Cliente'}
                    </p>
                    <p className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-1">
                      <Clock className="w-3 h-3" />
                      {res.fechaInicio} → {res.fechaFin} ({res.dias} días) • Creada{' '}
                      {formatDateShort(res.fechaCreacion)}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusBadgeClasses(
                        res.estado
                      )}`}
                    >
                      {res.estado}
                    </span>
                    <span className="text-sm font-black text-[#003853]">
                      {formatCurrency(res.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Side Panel: Summary & Shortcuts */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#003853]">
              Estado de Sincronización
            </h3>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#003853]">Catálogo de Vehículos</span>
                <span
                  className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                    vehiclesFromFirestore
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {vehiclesFromFirestore ? 'En Base de Datos' : 'Catálogo Local'}
                </span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                {vehiclesFromFirestore
                  ? 'Los cambios que realices en Vehículos se reflejan automáticamente en la página pública.'
                  : 'Importa los 9 vehículos iniciales desde la sección Vehículos para administrarlos en vivo.'}
              </p>
              {!vehiclesFromFirestore && (
                <Link
                  href="/admin/vehiculos"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#db5576] hover:underline pt-1"
                >
                  Ir a Vehículos <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-[#4882a1]" />
                <div>
                  <p className="text-xs font-bold text-[#003853]">Solicitudes de Renta</p>
                  <p className="text-[11px] text-gray-500">
                    Formulario completo (/rentar-auto)
                  </p>
                </div>
              </div>
              <span className="text-lg font-black text-[#003853]">{rentalsCount}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-2.5">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#003853]">
              Accesos Rápidos
            </h3>
            <Link
              href="/admin/vehiculos"
              className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 border border-gray-100 transition-colors"
            >
              <span className="text-xs font-bold text-[#003853]">Agregar o editar vehículos</span>
              <ArrowRight className="w-4 h-4 text-[#db5576]" />
            </Link>
            <Link
              href="/admin/reservas"
              className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 border border-gray-100 transition-colors"
            >
              <span className="text-xs font-bold text-[#003853]">Aprobar reservaciones pendientes</span>
              <ArrowRight className="w-4 h-4 text-[#db5576]" />
            </Link>
            <Link
              href="/admin/usuarios"
              className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 border border-gray-100 transition-colors"
            >
              <span className="text-xs font-bold text-[#003853]">Ver directorio de clientes</span>
              <ArrowRight className="w-4 h-4 text-[#db5576]" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
