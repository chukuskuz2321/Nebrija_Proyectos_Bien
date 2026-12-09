import React from 'react';
import { ArrowLeft, ShieldCheck, FileText, Lock, HardDrive, Mail } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface LegalPageProps {
  page: 'privacy' | 'terms';
  onNavigate: (path: string) => void;
}

export const LegalPages: React.FC<LegalPageProps> = ({ page, onNavigate }) => {
  const isPrivacy = page === 'privacy';

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#141413] flex flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-6 px-6 py-4 border-b border-[#E6E4DD] bg-[#FAF9F5]/95 backdrop-blur-xs">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <BrandLogo size={26} />
          <span className="font-display font-bold text-lg tracking-tight text-[#141413]">
            Proyectos Nebrija
          </span>
        </a>

        <nav className="flex items-center gap-4 text-xs font-medium text-[#5E5D59]">
          <a
            href="/privacidad"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacidad');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              isPrivacy
                ? 'text-[#141413] font-semibold border-b-2 border-[#D97757] py-1'
                : 'hover:text-[#141413]'
            }`}
          >
            Política de Privacidad
          </a>
          <a
            href="/terminos"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/terminos');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              !isPrivacy
                ? 'text-[#141413] font-semibold border-b-2 border-[#D97757] py-1'
                : 'hover:text-[#141413]'
            }`}
          >
            Términos de Servicio
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-3.5 py-2 rounded-lg bg-[#141413] hover:bg-[#2A2927] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al inicio</span>
          </button>
        </nav>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-10">
        {isPrivacy ? (
          <article className="rounded-2xl border border-[#E6E4DD] bg-white divide-y divide-[#E6E4DD] shadow-xs overflow-hidden">
            <div className="p-6 sm:p-8 bg-[#FAF9F5]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C6613F] mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>DOCUMENTO LEGAL OFICIAL · ÚLTIMA ACTUALIZACIÓN: NOVIEMBRE 2026</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#141413] tracking-tight mb-3">
                Política de Privacidad de Proyectos Nebrija App
              </h1>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Esta Política de Privacidad describe cómo <strong className="text-[#141413]">Proyectos Nebrija App</strong>{' '}
                (también conocida como <strong className="text-[#141413]">ChikiHub</strong>, accesible en{' '}
                <code className="text-[#141413] font-mono">https://nebrija-proyectos-bien.vercel.app</code>) recopila, utiliza,
                almacena y protege la información de los usuarios cuando utilizan nuestra plataforma colaborativa de gestión
                de proyectos académicos de informática y sus integraciones con los servicios de Google.
              </p>
            </div>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">01.</span>
                <span>Responsable del Tratamiento y Contacto</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                El titular y desarrollador responsable de <strong className="text-[#141413]">Proyectos Nebrija App</strong> es
                Adrián Belvis. Para cualquier consulta relacionada con la privacidad, solicitud de acceso, rectificación o
                eliminación de datos, puedes escribir directamente al correo electrónico de soporte:
              </p>
              <div className="p-3.5 rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] inline-flex items-center gap-2.5 text-xs font-mono text-[#141413]">
                <Mail className="w-4 h-4 text-[#C6613F]" />
                <span>adrianbelvis14@gmail.com</span>
              </div>
            </section>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">02.</span>
                <span>Qué Datos Recopilamos</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Recopilamos exclusivamente los datos estrictamente necesarios para ofrecer la colaboración en proyectos
                escolares de informática:
              </p>
              <ul className="space-y-2.5 text-sm text-[#5E5D59] list-disc list-inside leading-relaxed">
                <li>
                  <strong className="text-[#141413]">Cuenta del estudiante:</strong> nombre de usuario elegido por el alumno,
                  apodo o nombre visible y especialidad dentro del equipo.
                </li>
                <li>
                  <strong className="text-[#141413]">Información de cuenta de Google (OAuth 2.0):</strong> cuando decides conectar
                  tu cuenta de Google de forma voluntaria, recibimos tu dirección de correo electrónico y nombre de perfil
                  básico para autenticar tu sesión con Firebase Authentication y Google Drive.
                </li>
                <li>
                  <strong className="text-[#141413]">Archivos y carpetas de Google Drive (alcance limitado):</strong> únicamente
                  los archivos y carpetas creados, subidos o vinculados explícitamente por el usuario dentro de{' '}
                  <strong className="text-[#141413]">Proyectos Nebrija App</strong> para permitir su edición colaborativa en
                  Google Docs, Google Sheets y Google Slides, así como su exportación en formato <code>.ZIP</code>. No leemos,
                  indexamos ni modificamos otros archivos personales de tu Google Drive ajenos a la aplicación.
                </li>
                <li>
                  <strong className="text-[#141413]">Contenido del proyecto:</strong> carpetas, tareas asignadas, fechas de entrega
                  y anuncios del tablón creados voluntariamente en la aplicación.
                </li>
              </ul>
            </section>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">03.</span>
                <span>Cómo Utilizamos tus Datos</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#C6613F]">
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Sincronización con Google Drive</span>
                  </div>
                  <p className="text-xs text-[#5E5D59] leading-relaxed">
                    Crear la jerarquía de carpetas del proyecto, abrir archivos Office (.DOCX, .XLSX, .PPTX) en Google Docs,
                    Sheets o Slides, y exportar copias actualizadas para su entrega.
                  </p>
                </div>
                <div className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F5] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#2E6F40]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Seguridad y control de acceso</span>
                  </div>
                  <p className="text-xs text-[#5E5D59] leading-relaxed">
                    Restringir el acceso de cada proyecto únicamente a los compañeros autorizados y proteger los trabajos
                    académicos del grupo mediante permisos y contraseñas de proyecto.
                  </p>
                </div>
              </div>
              <p className="text-sm text-[#5E5D59] leading-relaxed pt-2">
                <strong className="text-[#141413]">Nunca vendemos, alquilamos ni compartimos tus datos personales</strong> con
                terceros con fines publicitarios, comerciales o de perfilado.
              </p>
            </section>

            <section className="p-6 sm:p-8 space-y-3 bg-[#FAF9F5]">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#2E6F40]">04.</span>
                <span>Cumplimiento de la Política de Datos de Usuario de Google API (Uso Limitado)</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                El uso y la transferencia por parte de <strong className="text-[#141413]">Proyectos Nebrija App</strong> de la
                información recibida de las API de Google a cualquier otra aplicación cumplirá estrictamente con la{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#C6613F] underline font-semibold"
                >
                  Política de datos de usuario de los servicios API de Google (Google API Services User Data Policy)
                </a>
                , incluidos los requisitos de <strong className="text-[#141413]">Uso limitado (Limited Use requirements)</strong>.
              </p>
            </section>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">05.</span>
                <span>Almacenamiento, Retención y Eliminación de Datos</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Puedes eliminar cualquier archivo, carpeta o proyecto completo directamente desde la aplicación en cualquier
                momento. Además, puedes revocar el acceso de <strong className="text-[#141413]">Proyectos Nebrija App</strong> a
                tu cuenta de Google en cualquier momento desde{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#C6613F] underline"
                >
                  https://myaccount.google.com/permissions
                </a>{' '}
                o solicitar el borrado completo escribiendo a{' '}
                <code className="text-[#141413] font-mono">adrianbelvis14@gmail.com</code>.
              </p>
            </section>
          </article>
        ) : (
          <article className="rounded-2xl border border-[#E6E4DD] bg-white divide-y divide-[#E6E4DD] shadow-xs overflow-hidden">
            <div className="p-6 sm:p-8 bg-[#FAF9F5]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#C6613F] mb-2">
                <FileText className="w-4 h-4" />
                <span>CONDICIONES DE USO · ÚLTIMA ACTUALIZACIÓN: NOVIEMBRE 2026</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#141413] tracking-tight mb-3">
                Términos de Servicio de Proyectos Nebrija App
              </h1>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Al acceder y utilizar <strong className="text-[#141413]">Proyectos Nebrija App</strong> (
                <code className="text-[#141413] font-mono">https://nebrija-proyectos-bien.vercel.app</code>), aceptas los
                siguientes términos diseñados para el uso educativo y colaborativo de proyectos de informática.
              </p>
            </div>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">01.</span>
                <span>Objeto de la Plataforma</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                <strong className="text-[#141413]">Proyectos Nebrija App</strong> es una herramienta gratuita orientada a grupos
                de estudiantes de informática para organizar proyectos en equipo, gestionar tareas y fechas de entrega,
                vincular y editar documentos en Google Docs, Sheets y Slides, y descargar carpetas completas en formato{' '}
                <code>.ZIP</code>.
              </p>
            </section>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">02.</span>
                <span>Uso Responsable y Propiedad de los Contenidos</span>
              </h2>
              <ul className="space-y-2 text-sm text-[#5E5D59] list-disc list-inside leading-relaxed">
                <li>
                  Todos los documentos, archivos, topologías y códigos subidos por los estudiantes siguen siendo propiedad
                  exclusiva de sus autores.
                </li>
                <li>
                  Los usuarios se comprometen a no subir contenido ilícito, malware o archivos que infrinjan derechos de
                  terceros.
                </li>
                <li>
                  Para garantizar la sostenibilidad 100% gratuita de la plataforma, cada espacio dispone de límites técnicos
                  razonables (hasta 5 proyectos activos y 50 MB por proyecto).
                </li>
              </ul>
            </section>

            <section className="p-6 sm:p-8 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#141413] flex items-center gap-2">
                <span className="font-mono text-xs text-[#C6613F]">03.</span>
                <span>Contacto</span>
              </h2>
              <p className="text-sm text-[#5E5D59] leading-relaxed">
                Si tienes dudas sobre estos Términos de Servicio o necesitas soporte técnico, escríbenos a{' '}
                <strong className="text-[#141413] font-mono">adrianbelvis14@gmail.com</strong>.
              </p>
            </section>
          </article>
        )}
      </main>

      <footer className="border-t border-[#E6E4DD] bg-white px-6 py-5">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#87867F]">
          <span>© 2026 Proyectos Nebrija App (ChikiHub) · adrianbelvis14@gmail.com</span>
          <div className="flex items-center gap-4">
            <a
              href="/privacidad"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacidad');
              }}
              className="hover:text-[#141413] transition-colors"
            >
              Política de Privacidad
            </a>
            <a
              href="/terminos"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terminos');
              }}
              className="hover:text-[#141413] transition-colors"
            >
              Términos de Servicio
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
