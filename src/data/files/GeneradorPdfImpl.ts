/**
 * Capa 4: GeneradorPdfImpl.
 * Construye el documento HTML siempre en apariencia clara (incluso cuando la app
 * opera en modo oscuro), incluye gráficas SVG inline de evolución somatométrica,
 * tablas clínicas y la leyenda obligatoria de deslinde médico, y lo compila a PDF
 * mediante expo-print.
 */

import * as Print from 'expo-print';
import type {
  DatosReporte,
  GeneradorPdf,
  ResultadoPdfCompilado,
} from '../../domain/services/ReporteService';
import type { MedicionSomatometrica } from '../../domain/models/types';

function escapeHtml(texto: string | null | undefined): string {
  if (!texto) {
    return '';
  }
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatearFechaTabla(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return escapeHtml(iso);
  }
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

interface PuntoGrafica {
  fecha: string;
  valor: number;
}

function construirGraficaSvg(params: {
  titulo: string;
  unidad: string;
  colorLinea: string;
  colorRelleno: string;
  puntos: PuntoGrafica[];
}): string {
  const { titulo, unidad, colorLinea, colorRelleno, puntos } = params;

  if (puntos.length === 0) {
    return `
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">${escapeHtml(titulo)}</span>
          <span class="chart-badge">${escapeHtml(unidad)}</span>
        </div>
        <div class="chart-empty">Sin mediciones registradas en este período.</div>
      </div>
    `;
  }

  const width = 480;
  const height = 165;
  const padLeft = 46;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const valores = puntos.map((p) => p.valor);
  const minRaw = Math.min(...valores);
  const maxRaw = Math.max(...valores);
  const span = maxRaw - minRaw;
  const paddingY = span === 0 ? Math.max(1, minRaw * 0.1) : span * 0.15;
  const minY = Math.max(0, minRaw - paddingY);
  const maxY = maxRaw + paddingY;
  const rangoY = maxY - minY || 1;

  const coords = puntos.map((p, index) => {
    const x =
      puntos.length === 1
        ? padLeft + plotW / 2
        : padLeft + (index / (puntos.length - 1)) * plotW;
    const y = padTop + plotH - ((p.valor - minY) / rangoY) * plotH;
    return { ...p, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints =
    coords.length > 1
      ? `${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} ${polylinePoints} ${coords[coords.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)}`
      : '';

  const gridLines = [0, 0.5, 1]
    .map((ratio) => {
      const y = padTop + ratio * plotH;
      const val = maxY - ratio * rangoY;
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#dce5f2" stroke-dasharray="3 3" stroke-width="1" />
        <text x="${padLeft - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="#596e86">${val.toFixed(1)}</text>
      `;
    })
    .join('');

  const mostrarEtiquetaValor = (idx: number): boolean => {
    if (coords.length <= 6) {
      return true;
    }
    return idx === 0 || idx === coords.length - 1;
  };

  const circlesAndLabels = coords
    .map((c, idx) => {
      const etiqueta = mostrarEtiquetaValor(idx)
        ? `<text x="${c.x.toFixed(1)}" y="${(c.y - 8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#1a314d">${c.valor.toFixed(1)}</text>`
        : '';
      return `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#ffffff" stroke="${colorLinea}" stroke-width="2.2" />
        ${etiqueta}
      `;
    })
    .join('');

  const firstDate = formatearFechaTabla(coords[0].fecha);
  const lastDate = formatearFechaTabla(coords[coords.length - 1].fecha);
  const xLabels =
    coords.length === 1
      ? `<text x="${coords[0].x.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="10" fill="#596e86">${firstDate}</text>`
      : `
        <text x="${coords[0].x.toFixed(1)}" y="${height - 8}" text-anchor="start" font-size="10" fill="#596e86">${firstDate}</text>
        <text x="${coords[coords.length - 1].x.toFixed(1)}" y="${height - 8}" text-anchor="end" font-size="10" fill="#596e86">${lastDate}</text>
      `;

  const ultimo = puntos[puntos.length - 1];

  return `
    <div class="chart-card">
      <div class="chart-header">
        <span class="chart-title">${escapeHtml(titulo)}</span>
        <span class="chart-badge">Último: ${ultimo.valor.toFixed(1)} ${escapeHtml(unidad)}</span>
      </div>
      <svg viewBox="0 0 ${width} ${height}" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
        ${gridLines}
        ${areaPoints ? `<polygon points="${areaPoints}" fill="${colorRelleno}" opacity="0.55" />` : ''}
        ${coords.length > 1 ? `<polyline fill="none" stroke="${colorLinea}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePoints}" />` : ''}
        ${circlesAndLabels}
        ${xLabels}
      </svg>
    </div>
  `;
}

function construirTablaMediciones(mediciones: MedicionSomatometrica[]): string {
  if (mediciones.length === 0) {
    return `<p class="empty-note">Sin mediciones somatométricas registradas en este período.</p>`;
  }

  const filas = mediciones
    .map(
      (m) => `
      <tr>
        <td>${formatearFechaTabla(m.fechaMedicion)}</td>
        <td class="num">${m.pesoKg.toFixed(2)} kg</td>
        <td class="num">${m.tallaCm.toFixed(1)} cm</td>
        <td class="num">${m.perimetroCefalicoCm.toFixed(1)} cm</td>
      </tr>`
    )
    .join('');

  return `
    <table>
      <thead>
        <tr>
          <th>Fecha</th>
          <th class="num">Peso</th>
          <th class="num">Talla / Longitud</th>
          <th class="num">Perímetro cefálico</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
  `;
}

function construirTablaVacunas(datos: DatosReporte): string {
  if (datos.vacunas.length === 0) {
    return `<p class="empty-note">Sin registros de vacunación en el período seleccionado.</p>`;
  }

  const filas = datos.vacunas
    .map(({ vacuna, registro }) => {
      const esAplicada = registro.estado === 'Aplicada';
      const badgeClass = esAplicada ? 'badge-ok' : 'badge-pending';
      const detalles = [registro.lote ? `Lote: ${registro.lote}` : '', registro.lugarAplicacion ?? '', registro.observaciones ?? '']
        .filter(Boolean)
        .join(' · ');

      return `
      <tr>
        <td><strong>${escapeHtml(vacuna.nombreVacuna)}</strong></td>
        <td>Dosis ${vacuna.numeroDosis}</td>
        <td>${escapeHtml(vacuna.etapaEtiqueta)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(registro.estado)}</span></td>
        <td>${formatearFechaTabla(registro.fechaAplicacion)}</td>
        <td>${detalles ? escapeHtml(detalles) : '—'}</td>
      </tr>`;
    })
    .join('');

  return `
    <table>
      <thead>
        <tr>
          <th>Vacuna</th>
          <th>Dosis</th>
          <th>Etapa</th>
          <th>Estado</th>
          <th>Fecha</th>
          <th>Detalle</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
  `;
}

function construirTablaHitos(datos: DatosReporte): string {
  if (datos.hitos.length === 0) {
    return `<p class="empty-note">Sin hitos del desarrollo registrados en el período seleccionado.</p>`;
  }

  const filas = datos.hitos
    .map(({ hito, registro }) => {
      const esAlcanzado = registro.estado === 'Alcanzado';
      const badgeClass = esAlcanzado ? 'badge-ok' : 'badge-pending';
      return `
      <tr>
        <td>${escapeHtml(hito.categoria)}</td>
        <td>${escapeHtml(hito.rangoEdadEtapa)}</td>
        <td>${escapeHtml(hito.descripcionHabilidad)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(registro.estado)}</span></td>
        <td>${formatearFechaTabla(registro.fechaConsecucion)}</td>
        <td>${registro.observaciones ? escapeHtml(registro.observaciones) : '—'}</td>
      </tr>`;
    })
    .join('');

  return `
    <table>
      <thead>
        <tr>
          <th>Categoría</th>
          <th>Etapa</th>
          <th>Habilidad observada</th>
          <th>Estado</th>
          <th>Fecha</th>
          <th>Observaciones</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
  `;
}

export class GeneradorPdfImpl implements GeneradorPdf {
  public construirHtml(datos: DatosReporte): string {
    const graficaPeso = construirGraficaSvg({
      titulo: 'Evolución de Peso',
      unidad: 'kg',
      colorLinea: '#2f6bff',
      colorRelleno: '#eaf1ff',
      puntos: datos.mediciones.map((m) => ({ fecha: m.fechaMedicion, valor: m.pesoKg })),
    });

    const graficaTalla = construirGraficaSvg({
      titulo: 'Evolución de Talla / Longitud',
      unidad: 'cm',
      colorLinea: '#1d9a78',
      colorRelleno: '#ddf5ec',
      puntos: datos.mediciones.map((m) => ({ fecha: m.fechaMedicion, valor: m.tallaCm })),
    });

    const graficaPerimetro = construirGraficaSvg({
      titulo: 'Evolución de Perímetro Cefálico',
      unidad: 'cm',
      colorLinea: '#6a50ce',
      colorRelleno: '#ebe4ff',
      puntos: datos.mediciones.map((m) => ({
        fecha: m.fechaMedicion,
        valor: m.perimetroCefalicoCm,
      })),
    });

    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte Pediátrico - ${escapeHtml(datos.infante.nombreCompleto)}</title>
  <style>
    @page { margin: 26px 24px; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, Arial, sans-serif;
      background-color: #ffffff;
      color: #1a314d;
      font-size: 12px;
      line-height: 1.45;
    }
    .banner {
      background: linear-gradient(135deg, #2f6bff 0%, #204bc7 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 20px 22px;
      margin-bottom: 16px;
    }
    .banner-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .banner h1 {
      margin: 0 0 4px 0;
      font-size: 20px;
      line-height: 1.25;
      color: #ffffff;
    }
    .banner-sub {
      margin: 0;
      font-size: 12px;
      color: #eaf1ff;
    }
    .pill {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 14px;
    }
    .card {
      background: #f5f8fd;
      border: 1px solid #dce5f2;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .card h2 {
      margin: 0 0 8px 0;
      font-size: 13px;
      color: #2f6bff;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .info-row {
      margin-bottom: 4px;
    }
    .info-label {
      color: #596e86;
      font-weight: 600;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      background: #ffffff;
      border: 1px solid #dce5f2;
      border-radius: 12px;
      padding: 10px 12px;
      text-align: center;
    }
    .kpi-value {
      font-size: 18px;
      font-weight: 700;
      color: #2f6bff;
    }
    .kpi-label {
      font-size: 11px;
      color: #596e86;
      margin-top: 2px;
    }
    .section {
      margin-bottom: 18px;
      page-break-inside: avoid;
    }
    .section-title {
      font-size: 15px;
      font-weight: 700;
      color: #1a314d;
      border-bottom: 2px solid #eaf1ff;
      padding-bottom: 5px;
      margin: 0 0 10px 0;
    }
    .charts-stack {
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .chart-card {
      background: #ffffff;
      border: 1px solid #dce5f2;
      border-radius: 12px;
      padding: 10px 12px;
      page-break-inside: avoid;
    }
    .chart-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .chart-title {
      font-size: 13px;
      font-weight: 700;
      color: #1a314d;
    }
    .chart-badge {
      background: #eaf1ff;
      color: #2f6bff;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
    }
    .chart-empty {
      color: #596e86;
      font-size: 11px;
      padding: 10px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: #ffffff;
      border: 1px solid #dce5f2;
      border-radius: 8px;
      overflow: hidden;
      font-size: 11px;
    }
    th {
      background: #eaf1ff;
      color: #1a314d;
      text-align: left;
      padding: 7px 8px;
      font-weight: 700;
      border-bottom: 1px solid #dce5f2;
    }
    td {
      padding: 6px 8px;
      border-bottom: 1px solid #eef3fa;
      vertical-align: top;
      color: #1a314d;
    }
    tr:last-child td {
      border-bottom: none;
    }
    .num {
      text-align: right;
      white-space: nowrap;
    }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
    }
    .badge-ok {
      background: #ddf5ec;
      color: #146b53;
    }
    .badge-pending {
      background: #fff1c8;
      color: #7d5700;
    }
    .empty-note {
      background: #f5f8fd;
      border: 1px dashed #dce5f2;
      border-radius: 10px;
      padding: 10px 12px;
      color: #596e86;
      margin: 0;
    }
    .disclaimer {
      margin-top: 16px;
      background: #fff1c8;
      border: 1px solid #f0d78c;
      border-radius: 12px;
      padding: 12px 14px;
      color: #1a314d;
      page-break-inside: avoid;
    }
    .disclaimer-title {
      font-weight: 700;
      margin-bottom: 4px;
      color: #7d5700;
    }
    .footer {
      margin-top: 10px;
      text-align: center;
      font-size: 10px;
      color: #596e86;
    }
  </style>
</head>
<body>
  <div class="banner">
    <div class="banner-top">
      <div>
        <h1>Reporte de Seguimiento Pediátrico</h1>
        <p class="banner-sub">${escapeHtml(datos.infante.nombreCompleto)} · ${escapeHtml(datos.edad.etiqueta)} · ${escapeHtml(datos.infante.sexo)}</p>
      </div>
      <span class="pill">${escapeHtml(datos.rangoEtiqueta)}</span>
    </div>
  </div>

  <div class="grid-2">
    <div class="card">
      <h2>Datos del infante</h2>
      <div class="info-row"><span class="info-label">Nombre:</span> ${escapeHtml(datos.infante.nombreCompleto)}</div>
      <div class="info-row"><span class="info-label">Nacimiento:</span> ${formatearFechaTabla(datos.infante.fechaNacimiento)} (${escapeHtml(datos.edad.etiqueta)})</div>
      <div class="info-row"><span class="info-label">Sexo:</span> ${escapeHtml(datos.infante.sexo)}</div>
      <div class="info-row"><span class="info-label">Alergias:</span> ${escapeHtml(datos.infante.alergias || 'Ninguna registrada')}</div>
      <div class="info-row"><span class="info-label">Antecedentes:</span> ${escapeHtml(datos.infante.antecedentesMedicos || 'Sin antecedentes registrados')}</div>
    </div>
    <div class="card">
      <h2>Cuidador responsable</h2>
      <div class="info-row"><span class="info-label">Nombre:</span> ${escapeHtml(datos.cuidador.nombreCompleto)}</div>
      <div class="info-row"><span class="info-label">Parentesco:</span> ${escapeHtml(datos.cuidador.parentesco)}</div>
      <div class="info-row"><span class="info-label">Teléfono:</span> ${escapeHtml(datos.cuidador.telefonoContacto || 'No registrado')}</div>
      <div class="info-row"><span class="info-label">Período del reporte:</span> ${escapeHtml(datos.rangoEtiqueta)}</div>
      <div class="info-row"><span class="info-label">Generado el:</span> ${escapeHtml(datos.fechaGeneracionEtiqueta)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-value">${datos.totales.mediciones}</div>
      <div class="kpi-label">Mediciones en período</div>
    </div>
    <div class="kpi">
      <div class="kpi-value">${datos.totales.vacunasAplicadas} / ${datos.totales.vacunasTotales}</div>
      <div class="kpi-label">Vacunas aplicadas</div>
    </div>
    <div class="kpi">
      <div class="kpi-value">${datos.totales.hitosAlcanzados} / ${datos.totales.hitosTotales}</div>
      <div class="kpi-label">Hitos alcanzados</div>
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">1. Curvas de evolución somatométrica</h2>
    <div class="charts-stack">
      ${graficaPeso}
      ${graficaTalla}
      ${graficaPerimetro}
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">2. Tabla de mediciones somatométricas</h2>
    ${construirTablaMediciones(datos.mediciones)}
  </div>

  <div class="section">
    <h2 class="section-title">3. Registro de vacunación</h2>
    ${construirTablaVacunas(datos)}
  </div>

  <div class="section">
    <h2 class="section-title">4. Hitos del desarrollo (EDI)</h2>
    ${construirTablaHitos(datos)}
  </div>

  <div class="disclaimer">
    <div class="disclaimer-title">Deslinde de responsabilidad médica</div>
    <div>${escapeHtml(datos.leyendaDeslinde)}</div>
  </div>

  <div class="footer">
    App de Seguimiento Pediátrico (ADS) · Documento generado localmente sin conexión · ${escapeHtml(datos.fechaGeneracionEtiqueta)}
  </div>
</body>
</html>`;
  }

  public async generar(datos: DatosReporte): Promise<ResultadoPdfCompilado> {
    const html = this.construirHtml(datos);
    const resultado = await Print.printToFileAsync({
      html,
      width: 612,
      height: 792,
      base64: true,
    });

    return {
      uri: resultado.uri,
      html,
      base64: resultado.base64,
    };
  }
}

export const generadorPdfImpl = new GeneradorPdfImpl();
