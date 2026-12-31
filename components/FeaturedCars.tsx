'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { defaultVehicles, fetchVehicles, Vehicle } from '@/lib/vehicles';

export default function FeaturedCars() {
  const [vehicles, setVehicles] = useState<Vehicle[]>(defaultVehicles.slice(0, 4));

  useEffect(() => {
    let active = true;
    fetchVehicles({ onlyAvailable: true }).then(({ vehicles: loaded }) => {
      if (!active || loaded.length === 0) return;
      const featured = loaded.filter((v) => v.featured);
      setVehicles((featured.length > 0 ? featured : loaded).slice(0, 4));
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      className="w-full bg-[#f8f9fb] py-16 px-6 md:px-12"
      style={{ fontFamily: 'var(--font-roboto), sans-serif' }}
    >
      <div className="max-w-screen-xl mx-auto">
        <div className="mb-10 text-left">
          <h2 className="text-3xl md:text-4xl font-bold text-[#003853] mb-1">
            Nuestros Autos
          </h2>
          <p className="text-sm md:text-base text-[#003853] uppercase tracking-wide">
            Renta Seguridad Y Confianza
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {vehicles.map((car) => (
            <div
              key={car.id}
              className="bg-white p-6 flex flex-col items-center text-center shadow-sm border border-gray-100 rounded-2xl overflow-hidden transition-transform hover:-translate-y-1 hover:shadow-md"
            >
              <div className="relative w-full h-32 md:h-40 mb-4 flex items-center justify-center">
                <img
                  src={car.image}
                  alt={car.name}
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <h3 className="text-lg font-bold text-gray-800 mb-1 uppercase">
                {car.name}
              </h3>
              <p className="text-[#db5576] text-sm mb-4 font-medium">
                {car.type}
              </p>
              <p className="text-gray-600 text-sm mb-6">
                Desde L.{car.price} / Día
              </p>

              <Link
                href={`/autos/${car.id}`}
                className="bg-[#db5576] hover:bg-[#c24a68] text-white px-8 py-2.5 rounded-full font-semibold text-sm transition-colors w-full sm:w-auto"
              >
                RESERVAR
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            href="/autos"
            className="bg-[#db5576] hover:bg-[#c24a68] text-white px-10 py-3 rounded-full font-semibold text-base transition-colors shadow-sm"
          >
            VER TODOS LOS AUTOS
          </Link>
        </div>
      </div>
    </section>
  );
}
