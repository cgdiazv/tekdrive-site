'use client';

import { Suspense, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import TermsModal from '@/components/TermsModal';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { collection, addDoc } from 'firebase/firestore'; 
import { storage, db } from '@/lib/firebase'; 
import { 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  Camera, 
  Trash2, 
  FileText, 
  ArrowRight,
  User,
  Briefcase,
  Home,
  CalendarDays,
  ShieldCheck,
  PenTool,
  UploadCloud,
  Car,
  X
} from 'lucide-react';

interface QuotedVehicle {
  autoId: string;
  nombreAuto: string;
  autoYear: string;
  autoColor: string;
  autoImage: string;
  precioPorDia: number;
  initialDays: number;
  initialTotal: number;
}

const initialFormData = {
  firstName: '', 
  lastName: '', 
  idNumber: '', 
  birthDate: '', 
  licenseNumber: '', 
  licenseExpiry: '', 
  email: '', 
  phone: '', 
  address: '', 
  referencePoint: '', 
  city: '', 
  state: '', 
  zipCode: '', 
  country: 'Honduras',
  workCompany: '', 
  workPosition: '', 
  workEmail: '', 
  workPhone: '', 
  workAddress1: '', 
  workAddress2: '', 
  workCity: '', 
  workState: '', 
  workZipCode: '',
  stayAddress1: '', 
  stayAddress2: '', 
  stayCity: '', 
  stayState: '', 
  stayZipCode: '',
  pickupDate: '', 
  pickupTime: '', 
  returnDate: '', 
  returnTime: '', 
  vehicleType: ''
};

function RentarAutoContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();

  const [formData, setFormData] = useState(() => ({
    ...initialFormData,
    firstName: searchParams.get('nombre') || '',
    lastName: searchParams.get('apellido') || '',
    email: searchParams.get('email') || '',
    phone: searchParams.get('telefono') || '',
    pickupDate: searchParams.get('fechaInicio') || '',
    returnDate: searchParams.get('fechaFin') || '',
    vehicleType: searchParams.get('vehicleType') || '',
  }));

  const [quoteInfo, setQuoteInfo] = useState<QuotedVehicle | null>(() => {
    const nombreAuto = searchParams.get('nombreAuto');
    if (!nombreAuto) return null;
    const precioPorDia = parseFloat(searchParams.get('precioPorDia') || '0') || 0;
    const initialDays = parseInt(searchParams.get('dias') || '0', 10) || 0;
    const initialTotal = parseFloat(searchParams.get('total') || '0') || 0;
    return {
      autoId: searchParams.get('autoId') || '',
      nombreAuto,
      autoYear: searchParams.get('autoYear') || '',
      autoColor: searchParams.get('autoColor') || '',
      autoImage: searchParams.get('autoImage') || '',
      precioPorDia,
      initialDays,
      initialTotal,
    };
  });

  const computedDays = (() => {
    if (formData.pickupDate && formData.returnDate) {
      const inicio = new Date(formData.pickupDate);
      const fin = new Date(formData.returnDate);
      const diff = Math.ceil((fin.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24));
      if (diff > 0) return diff;
    }
    return quoteInfo?.initialDays || 0;
  })();

  const computedTotal = quoteInfo
    ? computedDays > 0 && quoteInfo.precioPorDia > 0
      ? computedDays * quoteInfo.precioPorDia
      : quoteInfo.initialTotal
    : 0;

  // Estado multimedia
  const [licenseImg, setLicenseImg] = useState<string>('');
  const [idImg, setIdImg] = useState<string>('');
  const [selfieImg, setSelfieImg] = useState<string>('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);

  // Estados de proceso
  const [loadingFile, setLoadingFile] = useState<{ [key: string]: boolean }>({});
  const [isSending, setIsSending] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submitError, setSubmitError] = useState<string>('');
  const [hasSigned, setHasSigned] = useState(false);

  // Referencias para firma y cámara
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const isDrawing = useRef(false);

  const isUploadingAnyFile = Object.values(loadingFile).some(Boolean);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const dataUrlToBlob = (dataUrl: string): Blob => {
    const [header, base64] = dataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  };

  const compressImageFile = (
    file: File | Blob,
    maxDimension = 1200,
    quality = 0.72
  ): Promise<{ blob: Blob; dataUrl: string }> => {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        try {
          const renderCompressed = (targetMax: number, targetQuality: number) => {
            let { width, height } = img;
            if (width > targetMax || height > targetMax) {
              if (width >= height) {
                height = Math.round((height * targetMax) / width);
                width = targetMax;
              } else {
                width = Math.round((width * targetMax) / height);
                height = targetMax;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('No se pudo inicializar el canvas para comprimir la imagen.');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            return canvas.toDataURL('image/jpeg', targetQuality);
          };

          let dataUrl = renderCompressed(maxDimension, quality);
          // Si sigue pesando más de ~240 KB en base64, comprimimos un poco más
          if (dataUrl.length > 240_000) {
            dataUrl = renderCompressed(900, 0.55);
          }

          URL.revokeObjectURL(objectUrl);
          resolve({ blob: dataUrlToBlob(dataUrl), dataUrl });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      };

      img.src = objectUrl;
    });
  };

  const uploadBlobWithFallback = async (
    blob: Blob,
    fallbackDataUrl: string,
    pathKey: string,
    extension = 'jpg'
  ): Promise<string> => {
    const uploadPromise = (async () => {
      const randomId = Math.random().toString(36).slice(2, 8);
      const storageRef = ref(storage, `rentals/${Date.now()}_${randomId}_${pathKey}.${extension}`);
      const metadata = {
        contentType: blob.type || (extension === 'png' ? 'image/png' : 'image/jpeg'),
        customMetadata: {
          uploadedBy: user?.uid || 'anonymous'
        }
      };
      const snapshot = await uploadBytes(storageRef, blob, metadata);
      return await getDownloadURL(snapshot.ref);
    })();

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al subir a Storage')), 6_000)
    );

    try {
      return await Promise.race([uploadPromise, timeoutPromise]);
    } catch (err) {
      console.warn(`Storage upload fallback (${pathKey}) a DataURL comprimido:`, err);
      return fallbackDataUrl;
    }
  };

  const uploadToFirebase = async (file: File, pathKey: string, setUrl: (url: string) => void) => {
    setLoadingFile(prev => ({ ...prev, [pathKey]: true }));
    try {
      const { blob, dataUrl } = await compressImageFile(file, 1200, 0.72);
      const finalUrl = await uploadBlobWithFallback(blob, dataUrl, pathKey, 'jpg');
      setUrl(finalUrl);
    } catch (err) {
      console.error(`Error al procesar imagen (${pathKey}):`, err);
      alert('No se pudo procesar la imagen seleccionada. Por favor intenta con una foto en formato JPG o PNG.');
    } finally {
      setLoadingFile(prev => ({ ...prev, [pathKey]: false }));
    }
  };

  const startCamera = async () => {
    setCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      console.error(err);
      alert("No se pudo acceder a la cámara frontal. Por favor, asegúrese de otorgar los permisos en su navegador.");
      setCameraActive(false);
    }
  };

  const captureSelfie = async () => {
    if (!videoRef.current) return;
    const rawWidth = videoRef.current.videoWidth || 640;
    const rawHeight = videoRef.current.videoHeight || 480;
    const maxDim = 640;
    let width = rawWidth;
    let height = rawHeight;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      setSelfieImg(dataUrl);

      const stream = videoRef.current.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
      setCameraActive(false);

      setLoadingFile(prev => ({ ...prev, selfie: true }));
      try {
        const finalUrl = await uploadBlobWithFallback(dataUrlToBlob(dataUrl), dataUrl, 'selfie', 'jpg');
        setSelfieImg(finalUrl);
      } finally {
        setLoadingFile(prev => ({ ...prev, selfie: false }));
      }
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    isDrawing.current = true;
    setHasSigned(true);
    draw(e);
  };

  const stopDrawing = () => { 
    isDrawing.current = false; 
    canvasRef.current?.getContext('2d')?.beginPath(); 
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#003853';

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clearSignature = () => {
    const ctx = canvasRef.current?.getContext('2d');
    ctx?.clearRect(0, 0, canvasRef.current?.width || 0, canvasRef.current?.height || 0);
    setHasSigned(false);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isUploadingAnyFile) {
      alert("Por favor espere a que terminen de cargarse los archivos antes de enviar.");
      return;
    }

    if (!termsAccepted) { 
      alert("Debe aceptar los Términos y Condiciones de renta de vehículos para continuar."); 
      return; 
    }
    
    if (!licenseImg || !idImg || !selfieImg) {
      alert("Por favor asegúrese de cargar todos los documentos requeridos (Licencia, Identidad y Selfie) antes de enviar.");
      return;
    }

    if (!hasSigned) {
      alert("Por favor dibuje su firma digital en el recuadro antes de enviar la solicitud.");
      return;
    }

    setIsSending(true);
    setSubmitStatus('idle');
    setSubmitError('');

    let signatureImgUrl = '';
    if (canvasRef.current) {  
      const signatureDataUrl = canvasRef.current.toDataURL('image/png');
      signatureImgUrl = await uploadBlobWithFallback(
        dataUrlToBlob(signatureDataUrl),
        signatureDataUrl,
        'firma',
        'png'
      );
    }

    const timestamp = new Date().toISOString();
    const requestBody = {
      ...formData,
      ...(quoteInfo && {
        autoId: quoteInfo.autoId,
        nombreAuto: quoteInfo.nombreAuto,
        autoYear: quoteInfo.autoYear,
        autoColor: quoteInfo.autoColor,
        precioPorDia: quoteInfo.precioPorDia,
        dias: computedDays,
        total: computedTotal,
      }),
      licenseImgUrl: licenseImg,
      idImgUrl: idImg,
      selfieImgUrl: selfieImg,
      signatureImgUrl,
      createdAt: timestamp,
      status: 'Pendiente',
      ...(user && { userId: user.uid, userEmail: user.email })
    };

    try {
      // 1. Intentamos guardar en Firestore con timeout corto (5s) si el documento cabe bajo 1 MiB,
      // sin bloquear nunca el envío del correo si las reglas de Firestore restringen la colección 'rentals'.
      let savedDocId: string | undefined;
      try {
        const approxBytes = new Blob([JSON.stringify(requestBody)]).size;
        if (approxBytes < 900_000) {
          const docRef = await Promise.race([
            addDoc(collection(db, 'rentals'), requestBody),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Tiempo de espera agotado en Firestore')), 5_000)
            )
          ]);
          savedDocId = docRef.id;
        }
      } catch (firestoreErr) {
        console.warn('No se pudo guardar directamente en Firestore desde el cliente:', firestoreErr);
      }

      // 2. Enviamos el correo de notificación mediante la API
      const response = await fetch('/api/send-rent-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(savedDocId ? { ...requestBody, id: savedDocId } : requestBody)
      });

      if (response.ok) {
        setSubmitStatus('success');
        setFormData(initialFormData);
        setQuoteInfo(null);
        clearSignature();
        setLicenseImg(''); 
        setIdImg(''); 
        setSelfieImg('');
        setTermsAccepted(false);
      } else {
        let errorMessage = `Hubo un error al procesar el envío (HTTP ${response.status}). Por favor, intenta nuevamente.`;
        if (response.status === 413) {
          errorMessage = 'Las imágenes adjuntas superan el tamaño permitido. Intenta cargar fotos más livianas.';
        } else {
          try {
            const errorData = await response.json();
            if (errorData?.message) {
              errorMessage = errorData.message;
            }
          } catch {
            // La respuesta no es JSON (ej. timeout 504 o error HTML del servidor)
          }
        }
        setSubmitError(errorMessage);
        setSubmitStatus('error');
      }
    } catch (err) {
      console.error('Error al procesar solicitud de renta:', err);
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setSubmitError(`Hubo un error de conexión al procesar el envío${detail}. Por favor, intenta más tarde.`);
      setSubmitStatus('error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50/60 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        
        {/* Cabecera de Página */}
        <div className="space-y-3 text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#003853]/10 text-[#003853] text-xs font-bold tracking-wide uppercase">
            <ShieldCheck className="w-4 h-4 text-[#db5576]" />
            Renta Segura y Confiable
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#003853] sm:text-4xl">
            Rentar Auto en San Pedro Sula
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto font-normal">
            Completa el formulario y uno de nuestros asesores de Tekdrive se pondrá en contacto contigo a la brevedad para coordinar la entrega.
          </p>
        </div>

        {/* Resumen de Cotización (cuando viene desde /autos/[id]) */}
        {quoteInfo && (
          <div className="mb-6 bg-white rounded-3xl border border-[#003853]/15 shadow-md overflow-hidden">
            <div className="bg-[#003853] px-6 py-3 flex items-center justify-between text-white">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <Car className="w-4 h-4 text-[#db5576]" />
                Cotización Preseleccionada
              </div>
              <button
                type="button"
                onClick={() => setQuoteInfo(null)}
                className="inline-flex items-center gap-1 text-[11px] text-blue-100/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Quitar cotización
              </button>
            </div>
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {quoteInfo.autoImage && (
                  <div className="w-24 h-16 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-center p-1.5 shrink-0">
                    <img
                      src={quoteInfo.autoImage}
                      alt={quoteInfo.nombreAuto}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}
                <div>
                  <h3 className="text-base font-black text-[#003853] uppercase leading-tight">
                    {quoteInfo.nombreAuto}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {[
                      quoteInfo.autoYear && `Año ${quoteInfo.autoYear}`,
                      quoteInfo.autoColor,
                      quoteInfo.precioPorDia > 0 &&
                        `L.${quoteInfo.precioPorDia.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} / día`,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                    Tus fechas y datos de contacto ya fueron prellenados en el formulario.
                  </p>
                </div>
              </div>

              <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 shrink-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Estimado {computedDays > 0 ? `(${computedDays} ${computedDays === 1 ? 'día' : 'días'})` : ''}
                </p>
                <p className="text-2xl font-black text-[#db5576]">
                  L.{computedTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Formulario Principal */}
        <form onSubmit={handleFormSubmit} className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 shadow-xl space-y-10">
          
          {/* BLOQUE 1: INFORMACIÓN PERSONAL */}
          <div className="space-y-5">
            <h2 className="text-base font-bold text-[#003853] border-b border-slate-100 pb-3 flex items-center gap-2.5">
              <span className="p-1.5 bg-[#003853]/10 text-[#003853] rounded-lg">
                <User className="w-4 h-4" />
              </span>
              1. Información Personal
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nombres *</label>
                <input 
                  type="text" 
                  name="firstName" 
                  required 
                  value={formData.firstName} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Ej. Juan Carlos" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Apellidos *</label>
                <input 
                  type="text" 
                  name="lastName" 
                  required 
                  value={formData.lastName} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Ej. Pérez Gómez" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Número de Identificación o Pasaporte *</label>
                <input 
                  type="text" 
                  name="idNumber" 
                  required 
                  value={formData.idNumber} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Ej. 0501-1990-12345" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de Nacimiento *</label>
                <input 
                  type="date" 
                  name="birthDate" 
                  required 
                  value={formData.birthDate} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Número de Licencia *</label>
                <input 
                  type="text" 
                  name="licenseNumber" 
                  required 
                  value={formData.licenseNumber} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Ej. HN-0501199012345" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de Expiración de Licencia *</label>
                <input 
                  type="date" 
                  name="licenseExpiry" 
                  required 
                  value={formData.licenseExpiry} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
                <input 
                  type="email" 
                  name="email" 
                  required 
                  value={formData.email} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="nombre@correo.com" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono / WhatsApp *</label>
                <input 
                  type="tel" 
                  name="phone" 
                  required 
                  value={formData.phone} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Ej. +504 9999-9999" 
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dirección de Residencia *</label>
                  <input 
                    type="text" 
                    name="address" 
                    required 
                    value={formData.address} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="Colonia, calle, número de casa" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Punto de Referencia</label>
                  <input 
                    type="text" 
                    name="referencePoint" 
                    value={formData.referencePoint} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="Cerca de..." 
                  />
                </div>
              </div>

              <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ciudad *</label>
                  <input 
                    type="text" 
                    name="city" 
                    required 
                    value={formData.city} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="San Pedro Sula" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Estado/Provincia *</label>
                  <input 
                    type="text" 
                    name="state" 
                    required 
                    value={formData.state} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="Cortés" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Código Postal</label>
                  <input 
                    type="text" 
                    name="zipCode" 
                    value={formData.zipCode} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="21101" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">País de Residencia *</label>
                  <select 
                    name="country" 
                    value={formData.country} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] font-semibold text-slate-700 transition"
                  >
                    <option value="Honduras">Honduras</option>
                    <option value="Estados Unidos">Estados Unidos</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
              </div>

            </div>
          </div>

          {/* BLOQUE 2: INFORMACIÓN DE TRABAJO */}
          <div className="space-y-5">
            <h2 className="text-base font-bold text-[#003853] border-b border-slate-100 pb-3 flex items-center gap-2.5">
              <span className="p-1.5 bg-[#003853]/10 text-[#003853] rounded-lg">
                <Briefcase className="w-4 h-4" />
              </span>
              2. Información de Trabajo
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nombre de Empresa *</label>
                <input 
                  type="text" 
                  name="workCompany" 
                  required 
                  value={formData.workCompany} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Empresa donde labora" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Cargo *</label>
                <input 
                  type="text" 
                  name="workPosition" 
                  required 
                  value={formData.workPosition} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Puesto o profesión" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Trabajo *</label>
                <input 
                  type="email" 
                  name="workEmail" 
                  required 
                  value={formData.workEmail} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="correo@empresa.com" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono Trabajo *</label>
                <input 
                  type="tel" 
                  name="workPhone" 
                  required 
                  value={formData.workPhone} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Teléfono fijo o móvil laboral" 
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dirección de Trabajo *</label>
                  <input 
                    type="text" 
                    name="workAddress1" 
                    required 
                    value={formData.workAddress1} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="Dirección laboral principal" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dirección de Trabajo (Línea 2)</label>
                  <input 
                    type="text" 
                    name="workAddress2" 
                    value={formData.workAddress2} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                    placeholder="Edificio, suite o piso" 
                  />
                </div>
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ciudad Laboral *</label>
                  <input 
                    type="text" 
                    name="workCity" 
                    required 
                    value={formData.workCity} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Estado/Provincia Laboral *</label>
                  <input 
                    type="text" 
                    name="workState" 
                    required 
                    value={formData.workState} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Código Postal</label>
                  <input 
                    type="text" 
                    name="workZipCode" 
                    value={formData.workZipCode} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
              </div>

            </div>
          </div>

          {/* BLOQUE 3: INFORMACIÓN DE ALOJAMIENTO */}
          <div className="space-y-5">
            <h2 className="text-base font-bold text-[#003853] border-b border-slate-100 pb-3 flex items-center gap-2.5">
              <span className="p-1.5 bg-[#003853]/10 text-[#003853] rounded-lg">
                <Home className="w-4 h-4" />
              </span>
              3. Información de Alojamiento (Opcional)
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dirección de Alojamiento</label>
                <input 
                  type="text" 
                  name="stayAddress1" 
                  value={formData.stayAddress1} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Hotel, Airbnb o residencia temporal" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dirección de Alojamiento (Línea 2)</label>
                <input 
                  type="text" 
                  name="stayAddress2" 
                  value={formData.stayAddress2} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  placeholder="Habitación, apartamento o torre" 
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ciudad de Estadía</label>
                  <input 
                    type="text" 
                    name="stayCity" 
                    value={formData.stayCity} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Departamento</label>
                  <input 
                    type="text" 
                    name="stayState" 
                    value={formData.stayState} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Código Postal</label>
                  <input 
                    type="text" 
                    name="stayZipCode" 
                    value={formData.stayZipCode} 
                    onChange={handleInputChange} 
                    className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                  />
                </div>
              </div>

            </div>
          </div>

          {/* BLOQUE 4: DETALLES DE RENTA */}
          <div className="space-y-5">
            <h2 className="text-base font-bold text-[#003853] border-b border-slate-100 pb-3 flex items-center gap-2.5">
              <span className="p-1.5 bg-[#003853]/10 text-[#003853] rounded-lg">
                <CalendarDays className="w-4 h-4" />
              </span>
              4. Detalles de Renta
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de Recogida *</label>
                <input 
                  type="date" 
                  name="pickupDate" 
                  required 
                  value={formData.pickupDate} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hora de Recogida *</label>
                <input 
                  type="time" 
                  name="pickupTime" 
                  required 
                  value={formData.pickupTime} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Fecha de Devolución *</label>
                <input 
                  type="date" 
                  name="returnDate" 
                  required 
                  value={formData.returnDate} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hora de Devolución *</label>
                <input 
                  type="time" 
                  name="returnTime" 
                  required 
                  value={formData.returnTime} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] transition" 
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Vehículo *</label>
                <select 
                  name="vehicleType" 
                  required 
                  value={formData.vehicleType} 
                  onChange={handleInputChange} 
                  className="w-full min-w-0 rounded-xl border border-slate-200 p-2.5 text-base sm:text-sm bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-[#003853] font-semibold text-slate-700 transition"
                >
                  <option value="">Seleccione el tipo de vehículo</option>
                  <option value="CityRide">CityRide (solo San Pedro Sula)</option>
                  <option value="Turismo">Turismo (Sedán)</option>
                  <option value="Camioneta 5 pasajeros">Camioneta 5 pasajeros (SUV)</option>
                  <option value="Camioneta 7 pasajeros">Camioneta 7 pasajeros (Familiar)</option>
                  <option value="Pick Up doble cabina">Pick Up doble cabina 4x4</option>
                </select>
              </div>
            </div>
          </div>

          {/* BLOQUE 5: SUBIDA DE DOCUMENTACIÓN */}
          <div className="space-y-5">
            <h2 className="text-base font-bold text-[#003853] border-b border-slate-100 pb-3 flex items-center gap-2.5">
              <span className="p-1.5 bg-[#003853]/10 text-[#003853] rounded-lg">
                <FileText className="w-4 h-4" />
              </span>
              5. Documentación Requerida
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              
              {/* Cargar Licencia */}
              <div className="border border-slate-200 p-5 rounded-2xl bg-slate-50/50 text-center flex flex-col justify-center min-h-[130px] transition hover:bg-slate-50">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Imagen de Licencia de Conducir *
                </label>
                {licenseImg ? (
                  <div className="space-y-2">
                    <p className="text-xs text-emerald-600 font-bold flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Licencia cargada correctamente
                    </p>
                    <button 
                      type="button" 
                      onClick={() => setLicenseImg('')}
                      className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                    >
                      Cambiar archivo
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#003853] rounded-xl p-4 transition">
                    <UploadCloud className="w-6 h-6 text-slate-400" />
                    <span className="text-xs text-slate-600 font-medium">Seleccionar imagen de licencia</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => { 
                        if (e.target.files?.[0]) uploadToFirebase(e.target.files[0], 'licencia', setLicenseImg); 
                      }} 
                      className="hidden" 
                    />
                  </label>
                )}
                {loadingFile['licencia'] && (
                  <p className="text-xs text-[#003853] mt-2 animate-pulse flex items-center justify-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Subiendo archivo...
                  </p>
                )}
              </div>

              {/* Cargar Identidad */}
              <div className="border border-slate-200 p-5 rounded-2xl bg-slate-50/50 text-center flex flex-col justify-center min-h-[130px] transition hover:bg-slate-50">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Documento de Identidad / Pasaporte *
                </label>
                {idImg ? (
                  <div className="space-y-2">
                    <p className="text-xs text-emerald-600 font-bold flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Documento cargado correctamente
                    </p>
                    <button 
                      type="button" 
                      onClick={() => setIdImg('')}
                      className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                    >
                      Cambiar archivo
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#003853] rounded-xl p-4 transition">
                    <UploadCloud className="w-6 h-6 text-slate-400" />
                    <span className="text-xs text-slate-600 font-medium">Seleccionar imagen de identidad</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => { 
                        if (e.target.files?.[0]) uploadToFirebase(e.target.files[0], 'identidad', setIdImg); 
                      }} 
                      className="hidden" 
                    />
                  </label>
                )}
                {loadingFile['identidad'] && (
                  <p className="text-xs text-[#003853] mt-2 animate-pulse flex items-center justify-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Subiendo archivo...
                  </p>
                )}
              </div>
            </div>

            {/* MÓDULO SELFIE */}
            <div className="border border-slate-200 p-6 rounded-2xl bg-slate-50/50 flex flex-col items-center justify-center min-h-[160px]">
              <span className="text-xs font-bold text-slate-700 mb-3">Tomar Fotografía Selfie *</span>
              
              {selfieImg ? (
                <div className="text-center flex flex-col items-center animate-in fade-in duration-200">
                  <img src={selfieImg} alt="Selfie del solicitante" className="w-36 h-36 object-cover rounded-2xl border-2 border-[#003853] shadow-md" />
                  <button 
                    type="button" 
                    onClick={() => setSelfieImg('')} 
                    className="text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl px-3 py-1.5 mt-3 cursor-pointer transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Re-tomar Foto
                  </button>
                  {loadingFile['selfie'] && (
                    <p className="text-xs text-[#003853] mt-2 animate-pulse flex items-center justify-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Procesando selfie...
                    </p>
                  )}
                </div>
              ) : cameraActive ? (
                <div className="flex flex-col items-center gap-3 animate-in fade-in duration-200">
                  <video ref={videoRef} autoPlay playsInline className="w-56 h-42 object-cover bg-black rounded-2xl shadow-md border-2 border-[#003853]" />
                  <button 
                    type="button" 
                    onClick={captureSelfie} 
                    className="bg-[#db5576] hover:bg-[#c24a68] text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer transition flex items-center gap-2 shadow-md"
                  >
                    <Camera className="w-4 h-4" /> Capturar Foto
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <button 
                    type="button" 
                    onClick={startCamera} 
                    className="border-2 border-[#003853] text-[#003853] bg-white hover:bg-[#003853] hover:text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer transition flex items-center gap-2 shadow-sm"
                  >
                    <Camera className="w-4 h-4" /> Abrir Cámara Frontal
                  </button>
                  <p className="text-[11px] text-slate-500 text-center max-w-sm">
                    Requerimos una selfie clara del rostro del solicitante para validar la identidad con la documentación presentada.
                  </p>
                </div>
              )}
            </div>

          </div>

          {/* BLOQUE 6: CANVAS DE FIRMA DIGITAL */}
          <div className="space-y-4 flex flex-col items-center">
            <div className="text-center">
              <label className="block text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5">
                <PenTool className="w-4 h-4 text-[#db5576]" />
                6. Firma Digital (Dibuje su firma en el cuadro inferior) *
              </label>
              <p className="text-[11px] text-slate-500 mt-0.5">Use el ratón en computadora o su dedo en pantalla táctil.</p>
            </div>

            <div className="relative w-full max-w-lg">
              <canvas
                ref={canvasRef}
                width={500}
                height={150}
                onMouseDown={startDrawing}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onMouseMove={draw}
                onTouchStart={startDrawing}
                onTouchEnd={stopDrawing}
                onTouchMove={draw}
                className="border-2 border-dashed border-slate-300 bg-white rounded-2xl w-full h-36 cursor-crosshair touch-none shadow-inner"
              />
              <button 
                type="button" 
                onClick={clearSignature} 
                className="absolute top-3 right-3 border border-slate-200 bg-white text-slate-600 text-xs font-bold px-2.5 py-1 rounded-lg hover:bg-slate-100 cursor-pointer transition shadow-xs"
              >
                Borrar Firma
              </button>
            </div>
          </div>

          {/* TÉRMINOS Y ENVÍO */}
          <div className="pt-2 space-y-5">
            <label className="flex items-start space-x-3 text-xs text-slate-600 cursor-pointer bg-slate-50/80 p-4 rounded-2xl border border-slate-200">
              <input 
                type="checkbox" 
                checked={termsAccepted} 
                onChange={(e) => setTermsAccepted(e.target.checked)} 
                className="mt-0.5 rounded text-[#003853] h-4 w-4 focus:ring-[#003853]" 
              />
              <span>
                He leído y acepto los{' '}
                <button 
                  type="button" 
                  onClick={() => setIsTermsModalOpen(true)} 
                  className="text-[#db5576] font-bold underline hover:text-[#c24a68] transition"
                >
                  Términos y Condiciones
                </button>
                {' '}de renta de vehículos de Tekdrive Rent a Car.
              </span>
            </label>

            <button
              type="submit"
              disabled={isSending || isUploadingAnyFile}
              className={`w-full rounded-2xl py-4 text-sm font-bold text-white shadow-lg transition flex items-center justify-center gap-2 cursor-pointer ${
                isSending || isUploadingAnyFile
                  ? 'bg-slate-400 cursor-not-allowed' 
                  : 'bg-[#003853] hover:bg-[#db5576]'
              }`}
            >
              {isSending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Transmitiendo Solicitud...
                </>
              ) : isUploadingAnyFile ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Procesando Imágenes...
                </>
              ) : (
                <>
                  Enviar Solicitud de Renta
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </div>

          {/* BLOQUES DE NOTIFICACIONES */}
          <div>
            {submitStatus === 'success' && (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col items-center text-center animate-in fade-in duration-300">
                <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                <h3 className="text-base font-bold text-emerald-800 mt-2">
                  ¡Solicitud de renta transmitida con éxito!
                </h3>
                <p className="text-xs text-emerald-700 mt-1 max-w-md">
                  Hemos recibido tu solicitud y documentos. Uno de nuestros asesores en San Pedro Sula revisará tu expediente y se comunicará contigo a la brevedad.
                </p>
              </div>
            )}

            {submitStatus === 'error' && (
              <div className="p-5 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-800 flex items-center justify-center gap-2.5 animate-in fade-in duration-300">
                <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{submitError || 'Hubo un error al procesar el envío. Por favor, verifica tu conexión o intenta más tarde.'}</span>
              </div>
            )}
          </div>

        </form>

        {/* Modal de Términos */}
        <TermsModal isOpen={isTermsModalOpen} onClose={() => setIsTermsModalOpen(false)} />
      </div>
    </div>
  );
}

export default function RentarAutoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50/60">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#db5576]" />
        </div>
      }
    >
      <RentarAutoContent />
    </Suspense>
  );
}
