import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  ArrowLeft,
  FolderOpen,
  FileSpreadsheet,
  CheckSquare,
  FolderArchive,
  FileText,
  Presentation,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface ChikiOnboardingModalProps {
  onComplete: () => void;
}

const TOTAL_STEPS = 4;

export const ChikiOnboardingModal: React.FC<ChikiOnboardingModalProps> = ({ onComplete }) => {
  const [step, setStep] = useState<number>(0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF9F5] p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-xl rounded-2xl border border-[#DEDAD0] bg-white shadow-xl overflow-hidden flex flex-col justify-between min-h-[500px]"
      >
        {/* Top Progress Header */}
        <div className="px-6 py-4 border-b border-[#E6E4DD] bg-[#FAF9F5] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} />
            <span className="font-display font-bold text-sm text-[#141413]">
              Proyectos Nebrija
            </span>
            <span className="text-[#DEDAD0]">·</span>
            <span className="text-xs font-medium text-[#87867F]">
              Paso {step + 1} de {TOTAL_STEPS}
            </span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-medium text-[#5E5D59] hover:text-[#141413] underline cursor-pointer"
          >
            Saltar guía
          </button>
        </div>

        {/* Step Content */}
        <div className="p-6 sm:p-8 my-auto">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="step-0"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-[#FBEAE4] border border-[#D97757]/30 flex items-center justify-center mx-auto text-[#C6613F]">
                  <Users className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C6613F]">
                    Bienvenido a Proyectos Nebrija
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413]">
                    Todos los trabajos de tu grupo en un solo lugar
                  </h1>
                  <p className="text-sm text-[#5E5D59] max-w-md mx-auto leading-relaxed">
                    Olvídate de buscar archivos perdidos por WhatsApp o enviar 20 versiones por correo. Aquí todo tu equipo ve los mismos archivos y tareas al instante.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 text-left">
                  <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5]">
                    <p className="font-display font-bold text-sm text-[#141413]">1. Archivos</p>
                    <p className="text-xs text-[#5E5D59] mt-0.5">
                      Sube archivos o enlaza Google Docs.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5]">
                    <p className="font-display font-bold text-sm text-[#141413]">2. Tareas</p>
                    <p className="text-xs text-[#5E5D59] mt-0.5">
                      Reparte tareas a uno o a todo el grupo.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5]">
                    <p className="font-display font-bold text-sm text-[#141413]">3. Avisos</p>
                    <p className="text-xs text-[#5E5D59] mt-0.5">
                      Dejad notas importantes para la entrega.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div className="w-12 h-12 rounded-xl bg-[#FBEAE4] border border-[#D97757]/30 flex items-center justify-center text-[#C6613F]">
                  <FolderOpen className="w-6 h-6" />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C6613F]">
                    Paso 1 · Archivos y Google Docs
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#141413]">
                    Edita en equipo con Google Docs, Sheets y Slides
                  </h2>
                  <p className="text-sm text-[#5E5D59] leading-relaxed">
                    Puedes subir archivos desde tu ordenador o pegar el enlace de un documento de Google para que todos tus compañeros entren a editarlo con un clic.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] space-y-1.5">
                    <FileText className="w-5 h-5 text-[#C6613F]" />
                    <p className="font-semibold text-xs text-[#141413]">Word / Google Docs</p>
                    <p className="text-xs text-[#5E5D59]">Memorias y documentación del trabajo.</p>
                  </div>
                  <div className="p-4 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] space-y-1.5">
                    <FileSpreadsheet className="w-5 h-5 text-[#2E6F40]" />
                    <p className="font-semibold text-xs text-[#141413]">Excel / Sheets</p>
                    <p className="text-xs text-[#5E5D59]">Tablas de subredes, cálculos y presupuestos.</p>
                  </div>
                  <div className="p-4 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] space-y-1.5">
                    <Presentation className="w-5 h-5 text-amber-700" />
                    <p className="font-semibold text-xs text-[#141413]">PowerPoint / Slides</p>
                    <p className="text-xs text-[#5E5D59]">Presentaciones para exponer en clase.</p>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#2E6F40]">
                  <CheckSquare className="w-6 h-6" />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#2E6F40]">
                    Paso 2 · Organización sencilla
                  </span>
                  <h2 className="font-display text-2xl font-bold text-[#141413]">
                    Tareas claras y descarga en .ZIP con un clic
                  </h2>
                  <p className="text-sm text-[#5E5D59] leading-relaxed">
                    Asigna tareas a un compañero concreto o a todo el equipo, márcalas como terminadas con un clic y descarga todo el proyecto en un archivo <code className="font-mono text-[#141413]">.ZIP</code> cuando toque entregarlo.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#2E6F40] shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-[#141413]">
                          Terminar apartado de configuración de red
                        </p>
                        <p className="text-[11px] text-[#5E5D59]">Tarea grupal · Todo el equipo</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-[#2E6F40]">
                      Hecha
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FolderArchive className="w-5 h-5 text-[#C6613F] shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-[#141413]">
                          Descargar proyecto completo (.ZIP)
                        </p>
                        <p className="text-[11px] text-[#5E5D59]">
                          Listo para llevar en un USB o subir al campus virtual
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5 text-center"
              >
                <div className="w-16 h-16 rounded-2xl bg-[#FBEAE4] border border-[#D97757]/30 flex items-center justify-center mx-auto text-[#C6613F]">
                  <BrandLogo size={36} />
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C6613F]">
                    Todo listo para empezar
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141413]">
                    Entra con tu cuenta de Google y elige tu @usuario
                  </h2>
                  <p className="text-sm text-[#5E5D59] max-w-md mx-auto leading-relaxed">
                    En el siguiente paso podrás iniciar sesión con Google en un segundo, crear un proyecto nuevo o unirte al que hayan creado tus compañeros.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Navigation Bar */}
        <div className="px-6 py-4 border-t border-[#E6E4DD] bg-[#FAF9F5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Ir al paso ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  step === idx ? 'w-7 bg-[#D97757]' : 'w-2 bg-[#DEDAD0] hover:bg-[#87867F]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="h-10 px-4 rounded-xl border border-[#DEDAD0] bg-white hover:bg-[#F3F1EC] text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
            )}

            {step < TOTAL_STEPS - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="h-10 px-5 rounded-xl bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Siguiente</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="h-10 px-6 rounded-xl bg-[#141413] hover:bg-[#2A2927] text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Empezar ahora</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
