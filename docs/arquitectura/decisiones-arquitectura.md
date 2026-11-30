# Decisiones de Arquitectura y Conciliación (ADS 5CM2)

Este documento registra las decisiones técnicas adoptadas al trasladar el diseño de las **Actividades 4 y 5** y el archivo **Figma** a la implementación móvil.

## 1. Stack Tecnológico (`RNF-03`)
- **Framework:** React Native + **Expo (TypeScript)** orientado a Android 10+ e iOS 14+.
- **Navegación:** React Navigation (Stack + Bottom Tabs de 5 destinos: *Inicio*, *Crecim.*, *Vacunas*, *Hitos*, *Más*).
- **Gráficos vectoriales e iconos:** `react-native-svg` + iconos vectoriales exportados desde Figma en `assets/icons/`.

## 2. Arquitectura de Software
- Se adopta **Arquitectura en 5 Capas combinada con MVVM** (Actividad 5 §§4.3–4.4 y §7.2.1):
  1. **Capa 1 — Presentación (`src/presentation/screens`, `components`, `theme`, `navigation`):** Vistas reactivas sin lógica de negocio.
  2. **Capa 2 — Lógica de Presentación (`src/presentation/viewmodels`):** ViewModels por módulo (`Perfil`, `Crecimiento`, `Vacunacion`, `Hitos`, `Reporte`, `Respaldo`, `Apariencia`).
  3. **Capa 3 — Lógica de Negocio y Dominio (`src/domain/models`, `services`, `iterators`):** 7 entidades de dominio, `ValidacionService`, servicios por caso de uso e iterador `RegistrosPorRango`.
  4. **Capa 4 — Acceso a Datos (`src/data/database`, `repositories`, `security`, `files`):** `DatabaseManager` (Singleton), repositorios con transacciones ACID, `CifradoManager` y `GestorArchivos`.
  5. **Capa 5 — Datos:** SQLite local + archivos exportados (`.pdf` y respaldo cifrado `.adsdb`).

## 3. Conciliación de Puntos Abiertos (Act. 5 §9.2 y Figma Panel 06)
1. **Eliminación de perfiles de infante (`CU-01` / §8.2 corrección 9):**
   - **Decisión:** Permitida (además de crear, seleccionar, consultar y editar), solicitando confirmación explícita y ejecutando borrado en cascada (`ON DELETE CASCADE`) sobre mediciones, registros de vacunación e hitos asociados.
2. **Protección con contraseña del Reporte PDF (`CU-06` / §4.1 vs §5.2.9):**
   - **Decisión:** Protección **opcional** mediante interruptor antes de generar/compartir el PDF. Sin contraseña se muestra la advertencia de datos sensibles para consulta/impresión rápida; con contraseña se protege el documento exportado.
3. **Cifrado AES-256 compatible con Expo Go y Builds Nativos (`RNF-02`):**
   - **`CifradoManager` + `expo-secure-store` + `@noble/ciphers` (AES-256-GCM):** Cifra los datos sensibles antes de persistirlos en `expo-sqlite` utilizando una llave aleatoria de 256 bits almacenada en Android Keystore / iOS Keychain, permitiendo ejecutar y probar la app con cifrado real directamente en **Expo Go**.
   - Adicionalmente, al compilar un **Development/Production Build** (EAS Build / `expo prebuild`), puede habilitarse `useSQLCipher: true` en `expo-sqlite` para cifrado completo de archivo sin modificar las capas de negocio ni presentación.
   - Los respaldos locales (`CU-07`) se cifran completos con **AES-256-GCM** usando una llave derivada mediante **PBKDF2-SHA256** a partir de la contraseña del cuidador (mínimo 8 caracteres).
