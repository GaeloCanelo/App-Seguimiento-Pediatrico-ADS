/**
 * Capa 4 / 5: Catálogos normativos de referencia (México).
 * - VACUNA: basado en el Esquema Nacional de Vacunación de México (0 a 5 años).
 * - HITO_DESARROLLO: basado en el Manual de la Prueba EDI (Evaluación del Desarrollo Infantil, SSA México).
 */

import { CategoriaHito } from '../../domain/models/types';

export interface VacunaCatalogoItem {
  nombreVacuna: string;
  numeroDosis: number;
  edadRecomendadaMeses: number;
  etapaEtiqueta: '0–12 meses' | '12–24 meses' | '2–5 años';
  descripcion: string;
}

export interface HitoCatalogoItem {
  categoria: CategoriaHito;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
}

export const CATALOGO_VACUNAS_MEXICO: readonly VacunaCatalogoItem[] = [
  // Etapa 0–12 meses
  {
    nombreVacuna: 'BCG',
    numeroDosis: 1,
    edadRecomendadaMeses: 0,
    etapaEtiqueta: '0–12 meses',
    descripcion: 'Al nacer · Previene formas graves de tuberculosis (meníngea y miliar).',
  },
  {
    nombreVacuna: 'Hepatitis B',
    numeroDosis: 1,
    edadRecomendadaMeses: 0,
    etapaEtiqueta: '0–12 meses',
    descripcion: 'Al nacer (primeras 24 horas) · Previene infección por el virus de la Hepatitis B.',
  },
  {
    nombreVacuna: 'Hexavalente acelular',
    numeroDosis: 1,
    edadRecomendadaMeses: 2,
    etapaEtiqueta: '0–12 meses',
    descripcion: '2 meses · Difteria, tosferina, tétanos, poliomielitis, Hib y Hepatitis B.',
  },
  {
    nombreVacuna: 'Rotavirus',
    numeroDosis: 1,
    edadRecomendadaMeses: 2,
    etapaEtiqueta: '0–12 meses',
    descripcion: '2 meses · Previene gastroenteritis aguda grave por rotavirus.',
  },
  {
    nombreVacuna: 'Neumocócica conjugada',
    numeroDosis: 1,
    edadRecomendadaMeses: 2,
    etapaEtiqueta: '0–12 meses',
    descripcion: '2 meses · Previene infecciones invasivas por Streptococcus pneumoniae.',
  },
  {
    nombreVacuna: 'Hexavalente acelular',
    numeroDosis: 2,
    edadRecomendadaMeses: 4,
    etapaEtiqueta: '0–12 meses',
    descripcion: '4 meses · Segunda dosis del esquema primario hexavalente.',
  },
  {
    nombreVacuna: 'Rotavirus',
    numeroDosis: 2,
    edadRecomendadaMeses: 4,
    etapaEtiqueta: '0–12 meses',
    descripcion: '4 meses · Segunda dosis contra gastroenteritis por rotavirus.',
  },
  {
    nombreVacuna: 'Neumocócica conjugada',
    numeroDosis: 2,
    edadRecomendadaMeses: 4,
    etapaEtiqueta: '0–12 meses',
    descripcion: '4 meses · Segunda dosis contra enfermedad neumocócica.',
  },
  {
    nombreVacuna: 'Hexavalente acelular',
    numeroDosis: 3,
    edadRecomendadaMeses: 6,
    etapaEtiqueta: '0–12 meses',
    descripcion: '6 meses · Tercera dosis del esquema primario hexavalente.',
  },
  {
    nombreVacuna: 'Influenza estacional',
    numeroDosis: 1,
    edadRecomendadaMeses: 6,
    etapaEtiqueta: '0–12 meses',
    descripcion: '6 meses · Primera dosis en temporada invernal contra influenza.',
  },
  {
    nombreVacuna: 'Influenza estacional',
    numeroDosis: 2,
    edadRecomendadaMeses: 7,
    etapaEtiqueta: '0–12 meses',
    descripcion: '7 meses · Segunda dosis al mes de la primera en primovacunación.',
  },

  // Etapa 12–24 meses
  {
    nombreVacuna: 'SRP (Triple Viral)',
    numeroDosis: 1,
    edadRecomendadaMeses: 12,
    etapaEtiqueta: '12–24 meses',
    descripcion: '12 meses · Protege contra sarampión, rubéola y parotiditis.',
  },
  {
    nombreVacuna: 'Neumocócica conjugada',
    numeroDosis: 3,
    edadRecomendadaMeses: 12,
    etapaEtiqueta: '12–24 meses',
    descripcion: '12 meses · Dosis de refuerzo contra neumococo.',
  },
  {
    nombreVacuna: 'Hexavalente acelular',
    numeroDosis: 4,
    edadRecomendadaMeses: 18,
    etapaEtiqueta: '12–24 meses',
    descripcion: '18 meses · Refuerzo del esquema hexavalente acelular.',
  },
  {
    nombreVacuna: 'SRP (Triple Viral)',
    numeroDosis: 2,
    edadRecomendadaMeses: 18,
    etapaEtiqueta: '12–24 meses',
    descripcion: '18 meses · Segunda dosis contra sarampión, rubéola y parotiditis.',
  },
  {
    nombreVacuna: 'Influenza estacional',
    numeroDosis: 3,
    edadRecomendadaMeses: 18,
    etapaEtiqueta: '12–24 meses',
    descripcion: '12–24 meses · Dosis anual de refuerzo en temporada invernal.',
  },

  // Etapa 2–5 años
  {
    nombreVacuna: 'Influenza estacional',
    numeroDosis: 4,
    edadRecomendadaMeses: 30,
    etapaEtiqueta: '2–5 años',
    descripcion: '2 a 5 años · Revacunación anual contra influenza estacional.',
  },
  {
    nombreVacuna: 'DPT (Triple Bacteriana)',
    numeroDosis: 1,
    edadRecomendadaMeses: 48,
    etapaEtiqueta: '2–5 años',
    descripcion: '4 años (48 meses) · Refuerzo contra difteria, tosferina y tétanos.',
  },
];

export const CATALOGO_HITOS_EDI: readonly HitoCatalogoItem[] = [
  // 0–3 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '0–3 meses',
    descripcionHabilidad: 'Sostiene la cabeza firme al cargarlo verticalmente o acostado boca abajo.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '0–3 meses',
    descripcionHabilidad: 'Abre las manos con frecuencia y sigue un objeto llamativo con la mirada.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '0–3 meses',
    descripcionHabilidad: 'Emite sonidos guturales o arrullos ("agú") y reacciona ante ruidos.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '0–3 meses',
    descripcionHabilidad: 'Sonríe espontáneamente en respuesta al rostro o voz del cuidador (sonrisa social).',
  },

  // 4–6 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '4–6 meses',
    descripcionHabilidad: 'Se voltea de boca arriba a boca abajo y se mantiene sentado con apoyo.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '4–6 meses',
    descripcionHabilidad: 'Alcanza y agarra objetos con toda la mano y los lleva hacia la boca.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '4–6 meses',
    descripcionHabilidad: 'Balbucea combinando vocales y consonantes ("ba", "ma") y gira hacia quien le habla.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '4–6 meses',
    descripcionHabilidad: 'Reconoce a sus cuidadores habituales, ríe a carcajadas y disfruta el juego frente al espejo.',
  },

  // 7–9 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '7–9 meses',
    descripcionHabilidad: 'Se sienta sin apoyo manteniendo el equilibrio e inicia el arrastre o gateo.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '7–9 meses',
    descripcionHabilidad: 'Transfiere objetos de una mano a otra e inicia agarre en pinza gruesa.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '7–9 meses',
    descripcionHabilidad: 'Repite sílabas dobles ("mamá", "papá", "tatá") y responde cuando lo llaman por su nombre.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '7–9 meses',
    descripcionHabilidad: 'Muestra cautela ante personas desconocidas y extiende los brazos para que lo carguen.',
  },

  // 10–12 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '10–12 meses',
    descripcionHabilidad: 'Se pone de pie sujetándose de muebles y da pasos laterales o con apoyo.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '10–12 meses',
    descripcionHabilidad: 'Toma objetos pequeños utilizando el dedo pulgar e índice (pinza fina).',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '10–12 meses',
    descripcionHabilidad: 'Dice al menos una palabra con intención, señala lo que desea y comprende "no".',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '10–12 meses',
    descripcionHabilidad: 'Imita gestos simples como decir adiós con la mano o aplaudir.',
  },

  // 13–18 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '13–18 meses',
    descripcionHabilidad: 'Camina solo de forma estable y se agacha para recoger un juguete sin caer.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '13–18 meses',
    descripcionHabilidad: 'Apila 2 o 3 cubos y realiza garabatos espontáneos con crayón.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '13–18 meses',
    descripcionHabilidad: 'Pronuncia de 4 a 10 palabras claras y obedece instrucciones verbales sencillas.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '13–18 meses',
    descripcionHabilidad: 'Bebe de un vaso con ayuda y muestra objetos de su interés al cuidador.',
  },

  // 19–24 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '19–24 meses',
    descripcionHabilidad: 'Corre con mayor coordinación, patea una pelota y sube escaleras tomado de la mano.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '19–24 meses',
    descripcionHabilidad: 'Construye torres de 4 o más cubos y pasa páginas de un libro grueso.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '19–24 meses',
    descripcionHabilidad: 'Une dos palabras en frases simples ("más agua", "mamá ven") y señala partes del cuerpo.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '19–24 meses',
    descripcionHabilidad: 'Imita actividades cotidianas del hogar y utiliza la cuchara para comer.',
  },

  // 25–36 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '25–36 meses',
    descripcionHabilidad: 'Salta con ambos pies juntos y sube escaleras alternando los pies con apoyo.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '25–36 meses',
    descripcionHabilidad: 'Copia trazos verticales u horizontales, desenrosca tapas y arma torres de 6+ cubos.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '25–36 meses',
    descripcionHabilidad: 'Formula oraciones de 3 o más palabras, dice su nombre y pregunta "¿qué?" o "¿por qué?".',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '25–36 meses',
    descripcionHabilidad: 'Comparte brevemente juguetes, participa en juego paralelo y coopera al vestirse.',
  },

  // 37–48 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '37–48 meses',
    descripcionHabilidad: 'Se sostiene en un pie por unos segundos y lanza una pelota por encima del hombro.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '37–48 meses',
    descripcionHabilidad: 'Copia un círculo, utiliza tijeras de punta roma y abotona prendas grandes.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '37–48 meses',
    descripcionHabilidad: 'Relata experiencias cortas comprensibles y reconoce colores o tamaños básicos.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '37–48 meses',
    descripcionHabilidad: 'Juega de forma cooperativa con otros niños, respeta turnos y expresa emociones.',
  },

  // 49–60 meses
  {
    categoria: 'Motor grueso',
    rangoEdadEtapa: '49–60 meses',
    descripcionHabilidad: 'Brinca en un solo pie, mantiene el equilibrio y atrapa una pelota con ambas manos.',
  },
  {
    categoria: 'Motor fino',
    rangoEdadEtapa: '49–60 meses',
    descripcionHabilidad: 'Dibuja una figura humana con al menos 4 partes y copia figuras simples como cruz o cuadrado.',
  },
  {
    categoria: 'Lenguaje',
    rangoEdadEtapa: '49–60 meses',
    descripcionHabilidad: 'Mantiene conversaciones fluidas usando tiempos verbales y comprende conceptos espaciales.',
  },
  {
    categoria: 'Social',
    rangoEdadEtapa: '49–60 meses',
    descripcionHabilidad: 'Se viste y va al baño de forma autónoma, sigue reglas de grupo y muestra empatía.',
  },
];
