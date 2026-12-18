import React from 'react';
import {
  HiOutlineClipboardDocumentList,
  HiOutlineArchiveBox,
  HiOutlineChartBar,
} from 'react-icons/hi2';
import IntroCard from '../components/IntroCard';

export default function Inicio() {
  const cards = [
    {
      title: 'Faena',
      text: 'Registrá las faenas y frigoríficos activos de forma rápida y segura.',
      icon: HiOutlineClipboardDocumentList,
    },
    {
      title: 'Decomisos',
      text: 'Controlá decomisos realizados con trazabilidad y precisión.',
      icon: HiOutlineArchiveBox,
    },
    {
      title: 'Remanentes',
      text: 'Visualizá los remanentes de cada jornada en tiempo real.',
      icon: HiOutlineChartBar,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero (misma imagen de portada, con la capa verde institucional) */}
      <section className="relative min-h-[60vh] pt-12 sm:pt-16 flex items-center justify-center text-center text-white overflow-hidden">
        <div
          className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: 'url("/png/portada.png")' }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-secondary opacity-85 z-10"></div>

        <div className="relative z-20 max-w-4xl mx-auto px-4 pb-16 sm:pb-20">
          <img
            src="/png/cteslogo.png"
            alt="Gobierno de Corrientes"
            className="mx-auto h-16 sm:h-20 mb-4 drop-shadow-lg"
          />
          <span className="inline-block mb-4 px-4 py-1 rounded-full bg-white/15 ring-1 ring-white/30 text-xs sm:text-sm font-medium tracking-wide backdrop-blur-sm">
            Ministerio de Producción · Gobierno de Corrientes
          </span>
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight drop-shadow-lg">
            SIFADECO
          </h1>
          <p className="mt-4 text-xl md:text-2xl max-w-2xl mx-auto drop-shadow-md">
            Sistema Integral de Gestión de Faenas &amp; Decomisos
          </p>
          <p className="mt-2 text-base md:text-lg opacity-90 drop-shadow-sm">
            Desarrollado por el Área de Sistemas del Ministerio de Producción de
            Corrientes
          </p>
        </div>

        {/* Curva inferior que enlaza con el contenido */}
        <svg
          className="absolute bottom-0 left-0 w-full h-12 sm:h-16 z-20 text-gray-50"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path fill="currentColor" d="M0,48 C360,96 1080,0 1440,40 L1440,80 L0,80 Z" />
        </svg>
      </section>

      {/* Tarjetas (suben sobre el borde de la portada) */}
      <section className="relative z-30 -mt-10 sm:-mt-14 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
          {cards.map(({ title, text, icon }) => (
            <div
              key={title}
              className="group bg-white rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col items-center text-center ring-1 ring-gray-100 hover:ring-green-300"
            >
              <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-green-50 text-primary mb-4 group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                {React.createElement(icon, { size: 28, 'aria-hidden': true })}
              </div>
              <h2 className="text-xl font-semibold text-primary mb-2">{title}</h2>
              <p className="text-gray-600 text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Presentación del portal */}
      <div className="px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <IntroCard />
      </div>
    </div>
  );
}
