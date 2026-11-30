# App Seguimiento Pediátrico ADS

Aplicación móvil multiplataforma (Android 10+ / iOS 14+) para el seguimiento pediátrico estructurado de infantes de 0 a 5 años en consultas de niño sano y Desarrollo Infantil Temprano (DIT), orientada a madres, padres o tutores en el CENDI **"Amalia Solórzano Cárdenas"**.

Proyecto desarrollado para la unidad de aprendizaje **Análisis y Diseño de Sistemas (5CM2)** — **ESCOM / IPN**.

---

## Alcance del Sistema

- **Arquitectura 100% local (offline):** sin servidores, sin nube y sin inicio de sesión.
- **Actor único (`ACT-01`):** Cuidador (madre, padre o tutor responsable).
- **Seguridad y confiabilidad:** Base de datos local SQLite cifrada con estándar AES-256 (p. ej. SQLCipher), custodia de llave en Android Keystore / iOS Keychain y transacciones atómicas ACID.
- **Deslinde médico:** Herramienta informativa y de registro; **no emite diagnósticos ni prescribe tratamientos** y no sustituye la Cartilla Nacional de Salud.

### Módulos y Requisitos Funcionales

| Requisito | Caso de Uso | Descripción |
| --- | --- | --- |
| **RF-01** | **CU-01** | Gestión de perfiles del cuidador e infante (alta, selección, consulta y edición). |
| **RF-02** | **CU-02 / CU-03** | Registro, historial cronológico, edición/eliminación y gráficas descriptivas de crecimiento (peso, talla/longitud y perímetro cefálico). |
| **RF-03** | **CU-04** | Esquema de vacunación con catálogo precargado, registro de dosis aplicadas y control de duplicados. |
| **RF-04** | **CU-05** | Hitos del Desarrollo Infantil Temprano (DIT) por categoría y etapa de edad. |
| **RF-05** | **CU-06** | Generación de reporte general en PDF (todo el historial o rango de fechas) con leyenda de deslinde médico, vista previa y opción de compartir. |
| **RF-06** | **CU-07** | Exportación e importación de respaldos locales `.db` cifrados con contraseña definida por el cuidador. |

---

## Estructura del Repositorio

```text
App-Seguimiento-Pediatrico-ADS/
├── assets/
│   └── icons/          # Iconografía vectorial exportada desde Figma
├── docs/
│   ├── arquitectura/   # Notas técnicas, diagramas y especificaciones
│   └── design-tokens.json  # Tokens de diseño (Claro / Oscuro) extraídos de Figma
├── src/                # Código fuente de la aplicación móvil
├── .gitignore
├── LICENSE             # MIT License
└── README.md
```

---

## Diseño UI/UX

El diseño oficial de pantallas, flujos, estados de error/vacío, variantes claro/oscuro y guía de componentes se encuentra en Figma:
- **Archivo:** *App Seguimiento Pediátrico ADS* (`01 · Claro`, `02 · Oscuro`, `03 · Adaptación iOS y Android`, `04 · Componentes y guía`).

---

## Licencia

Este proyecto se distribuye bajo la licencia **MIT**. Consulta el archivo [LICENSE](./LICENSE) para más detalles.
