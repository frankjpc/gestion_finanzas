'use client';

import React, { useEffect, useState, useTransition } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  StickyNote,
  X,
} from 'lucide-react';
import { FinancialWorkspaceState } from '@/lib/types';
import { updatePeriodNotesAction } from '@/app/actions/finanzas';

interface PeriodNotesCardProps {
  periodId: string;
  periodLabel: string;
  initialNote?: string;
  onWorkspaceUpdated: (
    workspace: FinancialWorkspaceState,
    options?: { inspectPeriodId?: string; openHistorial?: boolean }
  ) => void;
}

export default function PeriodNotesCard({
  periodId,
  periodLabel,
  initialNote = '',
  onWorkspaceUpdated,
}: PeriodNotesCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(initialNote);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setDraft(initialNote);
    setIsEditing(false);
    setErrorMsg(null);
  }, [periodId, initialNote]);

  const trimmedNote = (initialNote || '').trim();

  const handleSave = () => {
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await updatePeriodNotesAction(periodId, draft);
        if (res.success && res.workspace) {
          onWorkspaceUpdated(res.workspace, { inspectPeriodId: periodId });
          setIsEditing(false);
        } else {
          setErrorMsg(res.error || 'No se pudo guardar la nota.');
        }
      } catch {
        setErrorMsg('Error de conexión al guardar la nota. Intenta de nuevo.');
      }
    });
  };

  const handleCancel = () => {
    setDraft(initialNote);
    setErrorMsg(null);
    setIsEditing(false);
  };

  // Si no tiene nota y no está editando: solo un botón discreto (sin caja vacía grande)
  if (!trimmedNote && !isEditing) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-purple-50 border border-zinc-200/80 hover:border-purple-200 text-[11px] font-medium text-zinc-500 hover:text-purple-800 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Agregar nota del período</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-amber-50/55 border border-amber-200/80 rounded-[20px] px-4 py-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-900">
          <div className="w-7 h-7 rounded-full bg-amber-100/90 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
            <StickyNote className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-amber-950 tracking-tight">
              Notas del período · {periodLabel}
            </h3>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/80 hover:bg-white border border-amber-200/80 text-[11px] font-medium text-amber-900 transition cursor-pointer shrink-0"
          >
            <Pencil className="w-3 h-3" />
            <span>Editar</span>
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            rows={3}
            maxLength={1200}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Escribe una observación o aclaración contable para este trimestre..."
            className="w-full rounded-xl bg-white border border-amber-200 focus:border-purple-600 px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none resize-y"
          />

          {errorMsg && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-amber-800/70">
              {draft.length}/1200 caracteres (deja vacío para eliminar la nota)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isPending}
                onClick={handleCancel}
                className="h-8 px-3 rounded-full bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Cancelar</span>
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSave}
                className="h-8 px-3.5 rounded-full bg-[#6838a8] hover:bg-[#582d90] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Guardar nota</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-amber-950/90 leading-relaxed whitespace-pre-line">
          {trimmedNote}
        </p>
      )}
    </div>
  );
}
