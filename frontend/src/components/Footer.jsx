import React from 'react';
import { FaFacebookF, FaTwitter, FaInstagram } from 'react-icons/fa6';
import { Link } from 'react-router-dom';

const redes = [
  { href: 'https://www.facebook.com/ProduccionCorrientes', label: 'Facebook', Icono: FaFacebookF },
  { href: 'https://www.x.com/mp_ctes', label: 'Twitter', Icono: FaTwitter },
  { href: 'https://www.instagram.com/ministerio_produccion', label: 'Instagram', Icono: FaInstagram },
];

const linkPersona =
  'font-semibold text-white hover:text-secondary transition-colors';

export default function Footer() {
  // Año dinámico que cambia automáticamente cada año
  const currentYear = new Date().getFullYear();

  return (
    <footer className="barra-sistema bg-neutral-800 text-neutral-300 font-sans border-t-4 border-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-8 items-center text-sm">
          {/* Enlaces */}
          <div className="flex justify-center md:justify-start items-center gap-5 flex-wrap">
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacidad
            </Link>
            <span className="h-4 w-px bg-neutral-600" aria-hidden="true" />
            <Link to="/terms" className="hover:text-white transition-colors">
              Términos
            </Link>
          </div>

          {/* Institucional */}
          <div className="text-center space-y-1">
            <p className="text-white">
              © {currentYear} Ministerio de Producción de Corrientes
              
            </p>
            <span className="text-neutral-400 text-xs">Todos los derechos reservados</span>
            <p className="pt-1 text-sm font-semibold text-white">Área de Sistemas</p>
            <p className="text-sm text-neutral-400">
              Desarrollo técnico:{' '}
              <a
                href="https://www.linkedin.com/in/hernanalegre/"
                target="_blank"
                rel="noopener noreferrer"
                className={linkPersona}
              >
                Hernán Alegre
              </a>
              {' & '}
              <a
                href="https://www.linkedin.com/in/c-ivan-nunez/"
                target="_blank"
                rel="noopener noreferrer"
                className={linkPersona}
              >
                Iván Nuñez
              </a>
            </p>
            <p className="text-sm text-neutral-400">
              Dirección del proyecto:{' '}
              <a
                href="https://www.linkedin.com/in/ester-kroslak/"
                target="_blank"
                rel="noopener noreferrer"
                className={linkPersona}
              >
                Lic. Ester Kroslak
              </a>
            </p>
          </div>

          {/* Redes sociales */}
          <div className="flex justify-center md:justify-end gap-3">
            {redes.map(({ href, label, Icono }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className="flex items-center justify-center w-9 h-9 rounded-full bg-neutral-700 text-neutral-300 hover:bg-primary hover:text-white transition-colors"
              >
                <Icono size={16} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
