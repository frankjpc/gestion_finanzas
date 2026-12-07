'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, Lock, Loader2, ShieldCheck, User } from 'lucide-react';
import { loginAdminAction } from '@/app/actions/auth';

interface AdminLoginScreenProps {
  initialError?: string | null;
}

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
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#0c051a] flex items-center justify-center p-4 sm:p-6 lg:p-10 select-none">
      {/* =====================================================================
          ILUMINACIÓN AMBIENTAL DE FONDO (FIEL AL MODELO ADJUNTO)
          ===================================================================== */}
      {/* Resplandor inferior violeta intenso bajo las tarjetas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-8%] left-1/2 -translate-x-1/2 w-[85vw] max-w-[780px] h-[280px] rounded-full bg-gradient-to-r from-[#6d28d9] via-[#a855f7] to-[#7c3aed] opacity-75 blur-[95px]"
      />
      {/* Halo secundario superior derecho */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[6%] right-[12%] w-[360px] h-[360px] rounded-full bg-[#5b21b6]/35 blur-[110px]"
      />
      {/* Viñeta sutil oscura en bordes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(6,2,14,0.72)_100%)]"
      />

      {/* =====================================================================
          COMPOSICIÓN CENTRAL DE DOS TARJETAS ENSAMBLADAS
          ===================================================================== */}
      <div className="relative z-10 w-full max-w-[890px] flex flex-col md:flex-row items-center justify-center">
        {/* -------------------------------------------------------------------
            TARJETA IZQUIERDA: FORMULARIO DE ACCESO ADMIN
            ------------------------------------------------------------------- */}
        <section
          key={shakeKey}
          className={`w-full max-w-[440px] md:w-[445px] rounded-[30px] md:rounded-l-[34px] md:rounded-r-none border border-white/80 px-7 sm:px-11 py-9 sm:py-11 md:pr-14 relative z-10 ${errorMsg && shakeKey > 0 ? 'animate-shake' : ''
            }`}
          style={{
            background:
              'linear-gradient(145deg, #e7e3f1 0%, #f9f8fc 18%, #ffffff 55%, #efecf7 100%)',
            boxShadow:
              'inset 7px 7px 18px rgba(132, 118, 168, 0.22), inset -4px -4px 14px rgba(255, 255, 255, 0.95), 0 28px 65px -15px rgba(0, 0, 0, 0.72)',
          }}
        >
          {/* Título degradado púrpura */}
          <div className="text-center mb-8">
            <h1 className="text-[26px] sm:text-[29px] font-bold tracking-tight bg-gradient-to-r from-[#b45cff] via-[#8b3dff] to-[#4c1d95] bg-clip-text text-transparent">
              Iniciar sesión
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Campo: Nombre de usuario */}
            <div className="group relative">
              <label htmlFor="admin-username" className="sr-only">
                Nombre de usuario
              </label>
              <div className="flex items-center border-b border-zinc-400/85 pb-2.5 transition-colors group-focus-within:border-[#7c3aed]">
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  disabled={isPending}
                  placeholder="Usuario"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-transparent text-[15px] font-semibold text-zinc-900 placeholder:text-zinc-800 placeholder:font-semibold focus:outline-none pr-3 disabled:opacity-60"
                />
                <User className="w-[18px] h-[18px] text-zinc-800 group-focus-within:text-[#6d28d9] transition-colors shrink-0 stroke-[1.8]" />
              </div>
              <span className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#4c1d95] to-[#a855f7] transition-all duration-300 group-focus-within:w-full" />
            </div>

            {/* Campo: Contraseña */}
            <div className="group relative">
              <label htmlFor="admin-password" className="sr-only">
                Contraseña
              </label>
              <div className="flex items-center border-b border-zinc-400/85 pb-2.5 transition-colors group-focus-within:border-[#7c3aed]">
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
                  className="w-full bg-transparent text-[15px] font-semibold text-zinc-900 placeholder:text-zinc-800 placeholder:font-semibold focus:outline-none pr-3 disabled:opacity-60"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="text-zinc-800 hover:text-[#6d28d9] group-focus-within:text-[#6d28d9] transition-colors shrink-0 cursor-pointer"
                >
                  {showPassword ? (
                    <Eye className="w-[18px] h-[18px] stroke-[1.8]" />
                  ) : (
                    <Lock className="w-[18px] h-[18px] stroke-[1.8]" />
                  )}
                </button>
              </div>
              <span className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#4c1d95] to-[#a855f7] transition-all duration-300 group-focus-within:w-full" />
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

            {/* Botón principal estilo píldora con degradado oscuro -> violeta luminoso */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="w-full h-[52px] rounded-full text-white font-semibold text-[16px] tracking-wide flex items-center justify-center gap-2 transition-all duration-200 hover:brightness-110 active:scale-[0.99] disabled:opacity-65 cursor-pointer shadow-[0_12px_28px_-6px_rgba(124,58,237,0.58)]"
                style={{
                  background:
                    'linear-gradient(90deg, #1d073f 0%, #4c1d95 45%, #8b5cf6 82%, #a855f7 100%)',
                }}
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Validando acceso...</span>
                  </>
                ) : (
                  <span>Ingresar</span>
                )}
              </button>
            </div>

            {/* Pie discreto alineado a la derecha como en el modelo */}
            <div className="pt-1 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-zinc-700">
              <ShieldCheck className="w-3.5 h-3.5 text-[#6d28d9]" />
              <span>Acceso exclusivo administrativo</span>
            </div>
          </form>
        </section>

        {/* -------------------------------------------------------------------
            TARJETA DERECHA: ESCAPARATE VISUAL 3D CON LAPTOP INNOVART
            ------------------------------------------------------------------- */}
        <aside
          aria-hidden="true"
          className="w-full max-w-[440px] md:w-[435px] h-[300px] sm:h-[340px] md:h-[475px] mt-4 md:mt-0 md:-ml-5 rounded-[32px] sm:rounded-[38px] relative z-20 overflow-hidden flex flex-col justify-end"
          style={{
            background:
              'linear-gradient(150deg, #3c2669 0%, #6d3ce3 42%, #9d4edd 78%, #5b21b6 100%)',
            boxShadow:
              '-18px 0 38px -10px rgba(13, 5, 30, 0.52), 0 32px 70px -15px rgba(0, 0, 0, 0.78), inset 0 1px 1px rgba(255, 255, 255, 0.35)',
          }}
        >
          {/* Foco de luz blanca/lavanda superior (exacto al brillo superior del modelo) */}
          <div
            className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/3 w-[320px] h-[240px] rounded-full opacity-90 blur-[36px]"
            style={{
              background:
                'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(233,213,255,0.45) 45%, transparent 75%)',
            }}
          />

          {/* Escena de Laptop en perspectiva apoyada sobre pedestal */}
          <div className="relative z-10 w-full px-5 sm:px-7 pt-8 flex flex-col items-center justify-end flex-1">
            {/* Pantalla de la Laptop */}
            <div
              className="w-[88%] max-w-[330px] aspect-[16/10] rounded-t-[14px] bg-[#090612] p-[6px] sm:p-[7px] border border-white/20 shadow-[0_20px_40px_-10px_rgba(12,5,28,0.75)] relative"
              style={{
                transform: 'perspective(900px) rotateY(-8deg) rotateX(2deg)',
              }}
            >
              {/* Cámara notch superior */}
              <div className="absolute top-[3px] left-1/2 -translate-x-1/2 w-8 h-1 rounded-b-md bg-black z-20" />

              {/* Display interior con fondo completo Innovart-logo.jpg */}
              <div className="relative w-full h-full rounded-[9px] overflow-hidden bg-[#1a1c23] flex flex-col items-center justify-end pb-3.5 text-center">
                {/* Imagen completa de fondo */}
                <img
                  src="/Innovart-logo.jpg"
                  alt="INNOVART"
                  className="absolute inset-0 w-full h-full object-contain scale-[0.94] -translate-y-2 select-none pointer-events-none"
                />

                {/* Brillo ambiental violeta sutil sobre los bordes */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 45%, transparent 45%, rgba(76, 29, 149, 0.35) 100%)',
                  }}
                />

                {/* Icono menú esquina superior izquierda como en el mockup */}
                <div className="absolute top-2.5 left-3 flex flex-col gap-[2.5px] opacity-75 z-10">
                  <span className="w-3 h-[1.5px] bg-white rounded-full" />
                  <span className="w-3 h-[1.5px] bg-white rounded-full" />
                  <span className="w-2 h-[1.5px] bg-white rounded-full" />
                </div>

                {/* Barra luminosa blanca inferior dentro de la pantalla */}
                <div className="relative z-10 px-5 py-1 rounded-full bg-white/95 text-[#2e1065] text-[9px] font-bold uppercase tracking-widest shadow-[0_0_16px_rgba(255,255,255,0.5)]">
                  Gestión Financiera
                </div>
              </div>
            </div>

            {/* Base metálica del teclado de la Laptop */}
            <div
              className="w-[95%] max-w-[358px] h-[12px] sm:h-[14px] rounded-b-[10px] rounded-t-[2px] relative z-20 -mt-[1px]"
              style={{
                background:
                  'linear-gradient(90deg, #b8b2cc 0%, #e4e0f0 35%, #cbc4de 75%, #8f86ab 100%)',
                boxShadow: '0 8px 18px rgba(14, 6, 32, 0.55)',
                transform: 'perspective(900px) rotateY(-8deg)',
              }}
            >
              <div className="mx-auto w-12 h-[3px] bg-[#7c7397] rounded-b-md" />
            </div>

            {/* Pedestal / Base tapizada inferior (idéntica al soporte de la imagen) */}
            <div
              className="w-[116%] h-[82px] sm:h-[96px] md:h-[118px] -mx-8 -mt-1.5 rounded-t-[26px] relative z-10 border-t border-white/25"
              style={{
                background:
                  'linear-gradient(180deg, #8b82ad 0%, #6d6491 46%, #4b436b 48%, #584f7a 100%)',
                boxShadow: 'inset 0 4px 12px rgba(255,255,255,0.2)',
              }}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
