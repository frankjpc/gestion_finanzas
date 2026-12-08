'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Loader2,
  User,
} from 'lucide-react';
import { loginAdminAction } from '@/app/actions/auth';

interface AdminLoginScreenProps {
  initialError?: string | null;
}

const SCREEN_STARS = [
  { top: '14%', left: '26%', size: 2, opacity: 0.7 },
  { top: '20%', left: '12%', size: 2.5, opacity: 0.85 },
  { top: '31%', left: '21%', size: 3, opacity: 0.9 },
  { top: '18%', left: '44%', size: 1.5, opacity: 0.6 },
  { top: '12%', left: '62%', size: 2, opacity: 0.65 },
  { top: '26%', left: '84%', size: 2.5, opacity: 0.8 },
  { top: '42%', left: '89%', size: 2, opacity: 0.75 },
  { top: '48%', left: '14%', size: 1.5, opacity: 0.55 },
  { top: '76%', left: '18%', size: 1.5, opacity: 0.45 },
  { top: '74%', left: '83%', size: 2, opacity: 0.5 },
];

export default function AdminLoginScreen({ initialError = null }: AdminLoginScreenProps) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [shakeKey, setShakeKey] = useState(0);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('username', username.trim());
    formData.append('password', password);

    startTransition(async () => {
      const result = await loginAdminAction(formData);
      if (result.success) {
        router.replace('/');
        router.refresh();
      } else {
        setErrorMsg(result.error || 'No se pudo validar el acceso.');
        setShakeKey((k) => k + 1);
      }
    });
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden overflow-y-auto bg-[#0e0621] flex items-center justify-center p-4 sm:p-6 lg:p-10 select-none">
        {/* =====================================================================
          ILUMINACIÓN AMBIENTAL DE FONDO
          ===================================================================== */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-10%] left-1/2 -translate-x-1/2 w-[90vw] max-w-[920px] h-[300px] rounded-full bg-gradient-to-r from-[#4c1d95] via-[#7c3aed] to-[#5b21b6] opacity-55 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[-6%] right-[8%] w-[380px] h-[380px] rounded-full bg-[#6d28d9]/25 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(6,2,16,0.72)_100%)]"
        />

        {/* =====================================================================
          COMPOSICIÓN CENTRAL DE DOS TARJETAS ENSAMBLADAS
          ===================================================================== */}
        <div className="relative z-10 w-full max-w-[920px] flex flex-col-reverse md:flex-row items-center justify-center">
          {/* -------------------------------------------------------------------
            TARJETA IZQUIERDA (ABAJO EN MÓVIL): FORMULARIO BLANCO LIMPIO
            ------------------------------------------------------------------- */}
          <section
            key={shakeKey}
            className={`w-[94%] max-w-[416px] md:w-[450px] md:max-w-[450px] md:min-h-[415px] -mt-6 md:mt-0 rounded-b-[28px] rounded-t-[20px] md:rounded-l-[30px] md:rounded-r-none px-6 sm:px-12 pt-12 pb-9 sm:py-12 md:pr-14 relative z-10 flex flex-col justify-center ${
              errorMsg && shakeKey > 0 ? 'animate-shake' : ''
            }`}
            style={{
              background:
                'linear-gradient(90deg, #ffffff 0%, #ffffff 78%, #f3f1f9 100%)',
              boxShadow:
                '0 28px 60px -15px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 1)',
            }}
          >
            {/* Título + Subtítulo */}
            <div className="text-center mb-9">
              <h1 className="text-[28px] sm:text-[31px] font-bold tracking-tight bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#9333ea] bg-clip-text text-transparent">
                Iniciar sesión
              </h1>
              <p className="text-xs sm:text-[13px] text-zinc-500 mt-2 leading-relaxed">
                Ingresa tu nombre y la contraseña de acceso al dashboard
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Campo: Nombre */}
              <div className="group relative">
                <label htmlFor="admin-username" className="sr-only">
                  Tu nombre
                </label>
                <div className="flex items-center border-b border-zinc-300 pb-2.5 transition-colors group-focus-within:border-[#7c3aed]">
                  <input
                    id="admin-username"
                    name="username"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    autoComplete="name"
                    disabled={isPending}
                    placeholder="Tu nombre"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-transparent text-[15px] font-medium text-zinc-900 placeholder:text-zinc-500 placeholder:font-normal focus:outline-none pr-3 disabled:opacity-60"
                  />
                  <User className="w-[18px] h-[18px] text-zinc-500 group-focus-within:text-[#7c3aed] transition-colors shrink-0 stroke-[1.7]" />
                </div>
                <span className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#4c1d95] to-[#8b5cf6] transition-all duration-300 group-focus-within:w-full" />
              </div>

              {/* Campo: Contraseña (con ojo + candado a la derecha) */}
              <div className="group relative">
                <label htmlFor="admin-password" className="sr-only">
                  Contraseña
                </label>
                <div className="flex items-center border-b border-zinc-300 pb-2.5 transition-colors group-focus-within:border-[#7c3aed]">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    disabled={isPending}
                    placeholder="Contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent text-[15px] font-medium text-zinc-900 placeholder:text-zinc-500 placeholder:font-normal focus:outline-none pr-3 disabled:opacity-60"
                  />
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword((prev) => !prev)}
                      title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="text-zinc-400 hover:text-[#7c3aed] transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[17px] h-[17px] stroke-[1.7]" />
                      ) : (
                        <Eye className="w-[17px] h-[17px] stroke-[1.7]" />
                      )}
                    </button>
                    <Lock className="w-[17px] h-[17px] text-zinc-500 group-focus-within:text-[#7c3aed] transition-colors stroke-[1.7]" />
                  </div>
                </div>
                <span className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#4c1d95] to-[#8b5cf6] transition-all duration-300 group-focus-within:w-full" />
              </div>

              {/* Mensaje de error si falla la validación */}
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Botón píldora degradado morado oscuro -> violeta eléctrico */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full h-[50px] rounded-full text-white font-semibold text-[15px] tracking-wide flex items-center justify-center gap-2 transition-all duration-200 hover:brightness-110 active:scale-[0.99] disabled:opacity-65 cursor-pointer shadow-[0_14px_28px_-8px_rgba(124,58,237,0.62)]"
                  style={{
                    background:
                      'linear-gradient(90deg, #24095c 0%, #4c1d95 45%, #7c3aed 82%, #9333ea 100%)',
                  }}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Validando acceso...</span>
                    </>
                  ) : (
                    <span>Iniciar sesión</span>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* -------------------------------------------------------------------
            TARJETA DERECHA (ARRIBA SUPERPUESTA EN MÓVIL): PANEL MORADO + LAPTOP
            ------------------------------------------------------------------- */}
          <aside
            aria-hidden="true"
            className="w-full max-w-[440px] md:max-w-[700px] md:w-[500px] h-[270px] sm:h-[330px] md:h-[485px] md:-ml-4 rounded-[28px] sm:rounded-[32px] relative z-20 overflow-hidden flex items-center justify-center p-6 sm:p-9 border border-purple-400/20"
            style={{
              background:
                'radial-gradient(circle at 72% 18%, rgba(124, 58, 237, 0.28) 0%, transparent 52%), linear-gradient(145deg, #1a0938 0%, #281054 48%, #33156b 78%, #1b0a3d 100%)',
              boxShadow:
                '0 18px 36px -10px rgba(10, 3, 26, 0.58), -16px 0 36px -10px rgba(10, 3, 26, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.18)',
            }}
          >
            {/* Resplandor suave detrás de la laptop */}
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[240px] rounded-full opacity-45 blur-[55px]"
              style={{
                background:
                  'radial-gradient(circle, rgba(139, 92, 246, 0.5) 0%, transparent 70%)',
              }}
            />

            {/* Mockup de Laptop Frontal Minimalista */}
            <div className="relative z-10 w-full max-w-[385px] flex flex-col items-center">
              {/* Borde metálico plateado exterior de la pantalla */}
              <div className="w-[90%] rounded-t-[16px] p-[2px] bg-gradient-to-b from-zinc-200 via-zinc-300 to-zinc-500 shadow-[0_18px_40px_-10px_rgba(8,3,22,0.75)]">
                {/* Marco negro (bezel) */}
                <div className="relative bg-[#07070b] rounded-t-[14px] p-[8px] sm:p-[10px] pb-[10px]">
                  {/* Cámara web superior */}
                  <div className="absolute top-[4px] left-1/2 -translate-x-1/2 w-[5px] h-[5px] rounded-full bg-zinc-700/80 ring-1 ring-zinc-600/40" />

                  {/* Pantalla 16:10 ocupada al 100% por la imagen completa Innovart-logo.jpg */}
                  <div className="relative w-full aspect-[16/10] rounded-[6px] overflow-hidden bg-[#1a1c23]">
                    <img
                      src="/Innovart-logo.jpg"
                      alt="INNOVART"
                      className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
                    />

                    {/* Destellos de estrellas sutiles sobre la pantalla */}
                    {SCREEN_STARS.map((star, idx) => (
                      <span
                        key={idx}
                        className="pointer-events-none absolute z-10 rounded-full bg-white"
                        style={{
                          top: star.top,
                          left: star.left,
                          width: `${star.size}px`,
                          height: `${star.size}px`,
                          opacity: star.opacity * 0.75,
                          boxShadow: '0 0 6px rgba(255,255,255,0.75)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Base plateada frontal de la laptop (teclado + muesca central) */}
              <div className="relative w-full flex flex-col items-center">
                {/* Deck superior inclinado */}
                <div
                  className="w-full h-[18px] sm:h-[22px] rounded-b-[10px] rounded-t-[2px] flex flex-col items-center justify-start pt-[4px] relative"
                  style={{
                    background:
                      'linear-gradient(180deg, #e5e7eb 0%, #d4d4dc 55%, #9ca3af 100%)',
                    clipPath: 'polygon(4% 0%, 96% 0%, 100% 78%, 98% 100%, 2% 100%, 0% 78%)',
                  }}
                >
                  {/* Franja oscura del teclado */}
                  <div className="w-[78%] h-[6px] sm:h-[7px] rounded-[2px] bg-[#171820] shadow-inner" />
                  {/* Muesca central inferior */}
                  <div className="w-12 h-[3px] rounded-b-full bg-zinc-400/90 mt-[2px]" />
                </div>

                {/* Sombra de contacto realista debajo de la laptop */}
                <div
                  className="w-[92%] h-[14px] -mt-[4px] rounded-full blur-[9px] opacity-70"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(10, 3, 28, 0.92) 0%, transparent 72%)',
                  }}
                />
              </div>
            </div>
          </aside>
        </div>
      </div>
  );
}
