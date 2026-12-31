import { db } from '@/lib/firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { carsData, Car } from '@/data/cars';

export interface Vehicle {
  id: string;
  legacyId?: number;
  name: string;
  price: string;
  type: string;
  passengers: number;
  transmission: string;
  bags: number;
  year: number;
  color: string;
  image: string;
  hasAC: boolean;
  available: boolean;
  featured: boolean;
  plate?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>;

export const VEHICLE_TYPES = ['SUV', 'Sedán', 'Pickup', 'Camioneta', 'Compacto', 'Van'] as const;

export const AVAILABLE_FLEET_IMAGES = [
  { label: 'Ford Escape Blanco', path: '/ford-escape-blanco.webp' },
  { label: 'Ford Escape Verde', path: '/ford-escape-verde.webp' },
  { label: 'Ford Escape Cromado', path: '/ford-escape-cromado.webp' },
  { label: 'Ford Escape Plata', path: '/ford-escape-plata.webp' },
  { label: 'Ford Escape Gris', path: '/ford-escape-gris.webp' },
  { label: 'Ford Escape Negro', path: '/ford-escape-negro.webp' },
  { label: 'Jeep Patriot Negro', path: '/jeep-patriot-negro.webp' },
  { label: 'Mazda BT-50 Azul', path: '/mazda-bt50-azul.webp' },
  { label: 'Toyota Corolla Gris', path: '/toyota-corolla-gris.webp' },
] as const;

export const defaultVehicles: Vehicle[] = carsData.map((car: Car) => ({
  id: String(car.id),
  legacyId: car.id,
  name: car.name,
  price: car.price,
  type: car.type,
  passengers: car.passengers,
  transmission: car.transmission,
  bags: car.bags,
  year: car.year,
  color: car.color,
  image: car.image,
  hasAC: car.hasAC,
  available: true,
  featured: car.id <= 4,
  plate: '',
  notes: '',
}));

function normalizeVehicle(id: string, data: Record<string, unknown>): Vehicle {
  return {
    id,
    legacyId: typeof data.legacyId === 'number' ? data.legacyId : undefined,
    name: String(data.name || 'Vehículo'),
    price: String(data.price ?? '0.00'),
    type: String(data.type || 'SUV'),
    passengers: Number(data.passengers ?? 5),
    transmission: String(data.transmission || 'Automático'),
    bags: Number(data.bags ?? 4),
    year: Number(data.year ?? new Date().getFullYear()),
    color: String(data.color || ''),
    image: String(data.image || '/ford-escape-blanco.webp'),
    hasAC: data.hasAC !== false,
    available: data.available !== false,
    featured: Boolean(data.featured),
    plate: typeof data.plate === 'string' ? data.plate : '',
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

function sortVehicles(list: Vehicle[]): Vehicle[] {
  return [...list].sort((a, b) => {
    if (a.legacyId !== undefined && b.legacyId !== undefined) {
      return a.legacyId - b.legacyId;
    }
    if (a.legacyId !== undefined) return -1;
    if (b.legacyId !== undefined) return 1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export async function fetchVehicles(options?: {
  onlyAvailable?: boolean;
}): Promise<{ vehicles: Vehicle[]; fromFirestore: boolean }> {
  try {
    const snap = await getDocs(collection(db, 'vehiculos'));
    if (snap.empty) {
      const fallback = options?.onlyAvailable
        ? defaultVehicles.filter((v) => v.available)
        : defaultVehicles;
      return { vehicles: fallback, fromFirestore: false };
    }

    let vehicles = snap.docs.map((d) =>
      normalizeVehicle(d.id, d.data() as Record<string, unknown>)
    );
    vehicles = sortVehicles(vehicles);

    if (options?.onlyAvailable) {
      vehicles = vehicles.filter((v) => v.available);
    }

    return { vehicles, fromFirestore: true };
  } catch (error) {
    console.warn('No se pudieron cargar vehículos desde Firestore, usando catálogo local:', error);
    const fallback = options?.onlyAvailable
      ? defaultVehicles.filter((v) => v.available)
      : defaultVehicles;
    return { vehicles: fallback, fromFirestore: false };
  }
}

export async function fetchVehicleById(id: string): Promise<Vehicle | null> {
  try {
    const directSnap = await getDoc(doc(db, 'vehiculos', id));
    if (directSnap.exists()) {
      return normalizeVehicle(directSnap.id, directSnap.data() as Record<string, unknown>);
    }

    const numericId = Number(id);
    if (!Number.isNaN(numericId)) {
      const allSnap = await getDocs(collection(db, 'vehiculos'));
      const matched = allSnap.docs.find((d) => d.data().legacyId === numericId);
      if (matched) {
        return normalizeVehicle(matched.id, matched.data() as Record<string, unknown>);
      }
    }
  } catch (error) {
    console.warn('Error consultando vehículo en Firestore, usando fallback local:', error);
  }

  return defaultVehicles.find((v) => v.id === id || String(v.legacyId) === id) || null;
}

export async function seedDefaultVehicles(): Promise<void> {
  const now = new Date().toISOString();
  await Promise.all(
    defaultVehicles.map((vehicle) => {
      const { id, ...payload } = vehicle;
      return setDoc(
        doc(db, 'vehiculos', id),
        {
          ...payload,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    })
  );
}

export async function createVehicle(input: VehicleInput): Promise<Vehicle> {
  const now = new Date().toISOString();
  const payload = {
    ...input,
    name: input.name.trim(),
    price: parseFloat(String(input.price).replace(/,/g, '') || '0').toFixed(2),
    color: input.color.trim(),
    plate: (input.plate || '').trim(),
    notes: (input.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
  };
  const docRef = await addDoc(collection(db, 'vehiculos'), payload);
  return normalizeVehicle(docRef.id, payload);
}

export async function updateVehicle(
  id: string,
  input: Partial<VehicleInput>
): Promise<void> {
  const payload: Record<string, unknown> = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  if (input.name !== undefined) payload.name = input.name.trim();
  if (input.price !== undefined) {
    payload.price = parseFloat(String(input.price).replace(/,/g, '') || '0').toFixed(2);
  }
  if (input.color !== undefined) payload.color = input.color.trim();
  if (input.plate !== undefined) payload.plate = input.plate.trim();
  if (input.notes !== undefined) payload.notes = input.notes.trim();

  await updateDoc(doc(db, 'vehiculos', id), payload);
}

export async function removeVehicle(id: string): Promise<void> {
  await deleteDoc(doc(db, 'vehiculos', id));
}
