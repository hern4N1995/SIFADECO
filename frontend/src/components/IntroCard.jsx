// src/components/IntroCard.jsx
import React from "react";
import { HiOutlineCheckCircle } from "react-icons/hi2";

const puntos = [
  "Registro por tipo y categoría de animal",
  "Control sanitario y trazabilidad por establecimiento",
  "Visualización de datos con gráficos integrados como Power BI",
  "Interfaz alineada con el estilo institucional del Gobierno de Corrientes",
];

const IntroCard = () => {
  return (
    <section className="bg-white shadow-lg rounded-2xl max-w-5xl mx-auto overflow-hidden ring-1 ring-gray-100">
      <div className="h-1.5 bg-gradient-to-r from-primary to-secondary" aria-hidden="true" />
      <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
        <div>
          <h2 className="text-2xl font-bold mb-4 text-gray-800">
            Portal de Gestión de Faena y Decomisos
          </h2>
          <p className="text-gray-700 mb-4 leading-relaxed">
            Este sistema permite registrar y visualizar información sobre las tropas animales que ingresan a establecimientos para ser faenadas.
            Lleva el control del número de animales faenados, los decomisos realizados y los motivos sanitarios involucrados.
          </p>
          <p className="text-gray-600 italic border-l-4 border-secondary pl-3">
            Una herramienta clave para mejorar la toma de decisiones y fortalecer la sanidad animal.
          </p>
        </div>
        <ul className="space-y-3 self-center">
          {puntos.map((p) => (
            <li key={p} className="flex items-start gap-3 rounded-xl bg-gray-50 px-4 py-3 text-gray-700">
              <HiOutlineCheckCircle size={22} className="flex-shrink-0 text-primary mt-0.5" aria-hidden="true" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default IntroCard;
