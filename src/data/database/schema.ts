/**
 * Capa 5 / 4: Definición relacional SQLite (7 entidades de Act. 4 §6.2 y correcciones Act. 5 §5.3 y §8.2).
 */

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS CUIDADOR (
  idCuidador INTEGER PRIMARY KEY AUTOINCREMENT,
  nombreCompleto TEXT NOT NULL,
  parentesco TEXT NOT NULL CHECK (parentesco IN ('Madre', 'Padre', 'Tutor')),
  telefonoContacto TEXT
);

CREATE TABLE IF NOT EXISTS INFANTE (
  idInfante INTEGER PRIMARY KEY AUTOINCREMENT,
  idCuidador INTEGER NOT NULL,
  nombreCompleto TEXT NOT NULL,
  fechaNacimiento TEXT NOT NULL,
  sexo TEXT NOT NULL CHECK (sexo IN ('Femenino', 'Masculino')),
  alergias TEXT,
  antecedentesMedicos TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  FOREIGN KEY (idCuidador) REFERENCES CUIDADOR(idCuidador) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS MEDICION_SOMATOMETRICA (
  idMedicion INTEGER PRIMARY KEY AUTOINCREMENT,
  idInfante INTEGER NOT NULL,
  fechaMedicion TEXT NOT NULL,
  pesoKg REAL NOT NULL CHECK (pesoKg > 0),
  tallaCm REAL NOT NULL CHECK (tallaCm > 0),
  perimetroCefalicoCm REAL NOT NULL CHECK (perimetroCefalicoCm > 0),
  UNIQUE (idInfante, fechaMedicion),
  FOREIGN KEY (idInfante) REFERENCES INFANTE(idInfante) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS VACUNA (
  idVacuna INTEGER PRIMARY KEY AUTOINCREMENT,
  nombreVacuna TEXT NOT NULL,
  numeroDosis INTEGER NOT NULL,
  edadRecomendadaMeses INTEGER NOT NULL,
  etapaEtiqueta TEXT NOT NULL,
  descripcion TEXT
);

CREATE TABLE IF NOT EXISTS REGISTRO_VACUNACION (
  idRegistroVacuna INTEGER PRIMARY KEY AUTOINCREMENT,
  idInfante INTEGER NOT NULL,
  idVacuna INTEGER NOT NULL,
  fechaAplicacion TEXT,
  estado TEXT NOT NULL CHECK (estado IN ('Aplicada', 'Pendiente')),
  lote TEXT,
  lugarAplicacion TEXT,
  observaciones TEXT,
  CHECK (
    (estado = 'Pendiente' AND fechaAplicacion IS NULL) OR
    (estado = 'Aplicada' AND fechaAplicacion IS NOT NULL)
  ),
  UNIQUE (idInfante, idVacuna),
  FOREIGN KEY (idInfante) REFERENCES INFANTE(idInfante) ON DELETE CASCADE,
  FOREIGN KEY (idVacuna) REFERENCES VACUNA(idVacuna) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS HITO_DESARROLLO (
  idHito INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria TEXT NOT NULL CHECK (categoria IN ('Motor grueso', 'Motor fino', 'Lenguaje', 'Social')),
  rangoEdadEtapa TEXT NOT NULL,
  descripcionHabilidad TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS REGISTRO_HITO (
  idRegistroHito INTEGER PRIMARY KEY AUTOINCREMENT,
  idInfante INTEGER NOT NULL,
  idHito INTEGER NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('Alcanzado', 'Pendiente')),
  fechaConsecucion TEXT,
  observaciones TEXT,
  CHECK (
    (estado = 'Pendiente' AND fechaConsecucion IS NULL) OR
    (estado = 'Alcanzado' AND fechaConsecucion IS NOT NULL)
  ),
  UNIQUE (idInfante, idHito),
  FOREIGN KEY (idInfante) REFERENCES INFANTE(idInfante) ON DELETE CASCADE,
  FOREIGN KEY (idHito) REFERENCES HITO_DESARROLLO(idHito) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_medicion_infante_fecha
  ON MEDICION_SOMATOMETRICA(idInfante, fechaMedicion DESC);

CREATE INDEX IF NOT EXISTS idx_vacunacion_infante
  ON REGISTRO_VACUNACION(idInfante, idVacuna);

CREATE INDEX IF NOT EXISTS idx_hito_infante
  ON REGISTRO_HITO(idInfante, idHito);
`;

export const LIMPIAR_HUERFANOS_SQL = `
DELETE FROM REGISTRO_HITO WHERE idInfante NOT IN (SELECT idInfante FROM INFANTE);
DELETE FROM REGISTRO_VACUNACION WHERE idInfante NOT IN (SELECT idInfante FROM INFANTE);
DELETE FROM MEDICION_SOMATOMETRICA WHERE idInfante NOT IN (SELECT idInfante FROM INFANTE);
DELETE FROM INFANTE WHERE idCuidador NOT IN (SELECT idCuidador FROM CUIDADOR);
`;
