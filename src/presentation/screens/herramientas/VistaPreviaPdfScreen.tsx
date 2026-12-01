/**
 * Pantalla 22 · Vista previa del reporte PDF / .adspdf (CU-06 / RF-05).
 * Muestra la ficha del archivo generado, una previsualización clara del contenido
 * del documento (incluyendo el deslinde médico) y acciones para Guardar, Compartir
 * o Abrir/Descifrar en el visor del sistema.
 */

import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AdsButton,
  AdsCard,
  AdsField,
  AdsHeader,
  AdsIcon,
  AdsNotice,
} from '../../components';
import {
  reporteService,
  ResultadoGeneracionReporte,
} from '../../../domain/services/ReporteService';
import { LIMITES_TEXTO } from '../../../domain/services/ValidacionService';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsColors, AdsRadius, AdsSpacing, AdsTypography } from '../../theme/tokens';

export interface VistaPreviaPdfScreenProps {
  resultado: ResultadoGeneracionReporte;
  onBack?: () => void;
  onNuevoReporte?: () => void;
}

const LIGHT_PREVIEW = AdsColors.light;

export function VistaPreviaPdfScreen({
  resultado: resultadoInicial,
  onBack,
  onNuevoReporte,
}: VistaPreviaPdfScreenProps) {
  const { colors } = useAdsTheme();
  const [resultado, setResultado] = useState<ResultadoGeneracionReporte>(resultadoInicial);
  const [ocupado, setOcupado] = useState(false);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const [unlockModalVisible, setUnlockModalVisible] = useState(false);
  const [passwordUnlock, setPasswordUnlock] = useState('');
  const [errorUnlock, setErrorUnlock] = useState<string | null>(null);

  useEffect(() => {
    setResultado(resultadoInicial);
    setMensajeOk(null);
    setErrorAccion(null);
  }, [resultadoInicial]);

  const { datos } = resultado;
  const ultimasMediciones = datos.mediciones.slice(-4).reverse();

  const handleGuardar = async () => {
    setOcupado(true);
    setMensajeOk(null);
    setErrorAccion(null);
    try {
      const actualizado = await reporteService.guardarCopiaEnDocumentos(resultado);
      setResultado(actualizado);
      setMensajeOk(
        `Guardado en el almacenamiento interno de la app (${actualizado.archivoNombre}).`
      );
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : 'No se pudo guardar el archivo del reporte.'
      );
    } finally {
      setOcupado(false);
    }
  };

  const handleCompartir = async () => {
    setOcupado(true);
    setMensajeOk(null);
    setErrorAccion(null);
    try {
      await reporteService.compartirReporte(resultado);
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : 'No se pudo compartir el archivo del reporte.'
      );
    } finally {
      setOcupado(false);
    }
  };

  const handleAbrirVisor = async () => {
    if (resultado.protegidoConContrasena) {
      setPasswordUnlock('');
      setErrorUnlock(null);
      setUnlockModalVisible(true);
      return;
    }

    setOcupado(true);
    setMensajeOk(null);
    setErrorAccion(null);
    try {
      const abierto = await reporteService.abrirReporteEnDispositivo(resultado);
      if (!abierto) {
        await reporteService.compartirReporte(resultado);
      }
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : 'No se pudo abrir el PDF en el dispositivo.'
      );
    } finally {
      setOcupado(false);
    }
  };

  const handleConfirmarUnlock = async () => {
    if (!passwordUnlock) {
      setErrorUnlock('Ingresa la contraseña del archivo.');
      return;
    }
    setOcupado(true);
    setErrorUnlock(null);
    try {
      const abierto = await reporteService.abrirReporteEnDispositivo(
        resultado,
        passwordUnlock
      );
      setUnlockModalVisible(false);
      if (!abierto) {
        setMensajeOk('Archivo descifrado correctamente para vista previa.');
      }
    } catch (err) {
      setErrorUnlock(
        err instanceof Error ? err.message : 'Contraseña incorrecta o archivo dañado.'
      );
    } finally {
      setOcupado(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdsHeader
        title="Vista previa del reporte"
        subtitle={`${datos.infante.nombreCompleto} · ${datos.rangoEtiqueta}`}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AdsNotice
          variant={resultado.protegidoConContrasena ? 'mint' : 'amber'}
          icon={resultado.protegidoConContrasena ? 'lock' : 'alert'}
          title={
            resultado.protegidoConContrasena
              ? 'Reporte protegido con contraseña (.adspdf)'
              : 'PDF estándar sin contraseña'
          }
          body={resultado.advertenciaSeguridad}
        />

        {/* Metadatos del archivo generado */}
        <AdsCard style={styles.metaCard}>
          <View style={styles.metaHeader}>
            <View style={[styles.fileIconTile, { backgroundColor: colors.soft }]}>
              <AdsIcon
                name={resultado.protegidoConContrasena ? 'lock' : 'file'}
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[AdsTypography.label, { color: colors.ink }]} numberOfLines={2}>
                {resultado.archivoNombre}
              </Text>
              <Text style={[AdsTypography.caption, { color: colors.muted }]}>
                {resultado.tamanoLegible} · Generado el {datos.fechaGeneracionEtiqueta}
              </Text>
            </View>
          </View>
        </AdsCard>

        {/* Hoja simulada siempre en apariencia clara (espejo del PDF) */}
        <View
          style={[
            styles.paperPreview,
            {
              backgroundColor: LIGHT_PREVIEW.surface,
              borderColor: LIGHT_PREVIEW.border,
            },
          ]}
          testID="vista-previa-documento-claro"
        >
          <View
            style={[
              styles.paperBanner,
              { backgroundColor: LIGHT_PREVIEW.headerStart },
            ]}
          >
            <Text style={[AdsTypography.section, { color: LIGHT_PREVIEW.white }]}>
              Reporte de Seguimiento Pediátrico
            </Text>
            <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.soft }]}>
              {datos.infante.nombreCompleto} · {datos.edad.etiqueta} · {datos.infante.sexo}
            </Text>
            <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.soft }]}>
              Período: {datos.rangoEtiqueta}
            </Text>
          </View>

          <View style={styles.paperBody}>
            <View
              style={[
                styles.paperInfoBox,
                {
                  backgroundColor: LIGHT_PREVIEW.background,
                  borderColor: LIGHT_PREVIEW.border,
                },
              ]}
            >
              <Text style={[AdsTypography.label, { color: LIGHT_PREVIEW.primary }]}>
                Resumen de expediente
              </Text>
              <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.ink }]}>
                Cuidador: {datos.cuidador.nombreCompleto} ({datos.cuidador.parentesco})
              </Text>
              <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                Alergias: {datos.infante.alergias || 'Ninguna registrada'}
              </Text>
            </View>

            <View style={styles.paperKpiRow}>
              <View
                style={[
                  styles.paperKpi,
                  { borderColor: LIGHT_PREVIEW.border, backgroundColor: LIGHT_PREVIEW.surface },
                ]}
              >
                <Text style={[AdsTypography.section, { color: LIGHT_PREVIEW.primary }]}>
                  {datos.totales.mediciones}
                </Text>
                <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                  Mediciones
                </Text>
              </View>
              <View
                style={[
                  styles.paperKpi,
                  { borderColor: LIGHT_PREVIEW.border, backgroundColor: LIGHT_PREVIEW.surface },
                ]}
              >
                <Text style={[AdsTypography.section, { color: LIGHT_PREVIEW.primary }]}>
                  {datos.totales.vacunasAplicadas}/{datos.totales.vacunasTotales}
                </Text>
                <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                  Vacunas
                </Text>
              </View>
              <View
                style={[
                  styles.paperKpi,
                  { borderColor: LIGHT_PREVIEW.border, backgroundColor: LIGHT_PREVIEW.surface },
                ]}
              >
                <Text style={[AdsTypography.section, { color: LIGHT_PREVIEW.primary }]}>
                  {datos.totales.hitosAlcanzados}/{datos.totales.hitosTotales}
                </Text>
                <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                  Hitos EDI
                </Text>
              </View>
            </View>

            <View style={styles.paperSection}>
              <Text style={[AdsTypography.label, { color: LIGHT_PREVIEW.ink }]}>
                Gráficas SVG y tablas incluidas
              </Text>
              <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                Incluye curvas vectoriales de peso, talla y perímetro cefálico, tabla completa de
                mediciones, esquema de vacunación y logros del desarrollo.
              </Text>
            </View>

            {ultimasMediciones.length > 0 ? (
              <View style={styles.paperSection}>
                <Text style={[AdsTypography.label, { color: LIGHT_PREVIEW.ink }]}>
                  Últimas mediciones en el reporte
                </Text>
                {ultimasMediciones.map((m) => (
                  <View
                    key={m.idMedicion}
                    style={[styles.miniRow, { borderBottomColor: LIGHT_PREVIEW.border }]}
                  >
                    <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.muted }]}>
                      {m.fechaMedicion}
                    </Text>
                    <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.ink, fontWeight: '600' }]}>
                      {m.pesoKg.toFixed(2)} kg · {m.tallaCm.toFixed(1)} cm · PC {m.perimetroCefalicoCm.toFixed(1)} cm
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View
              style={[
                styles.paperDisclaimer,
                { backgroundColor: LIGHT_PREVIEW.amber },
              ]}
            >
              <Text style={[AdsTypography.caption, { color: LIGHT_PREVIEW.ink }]}>
                {datos.leyendaDeslinde}
              </Text>
            </View>
          </View>
        </View>

        {mensajeOk ? (
          <AdsNotice variant="mint" icon="check" title="Archivo listo" body={mensajeOk} />
        ) : null}

        {errorAccion ? (
          <AdsNotice
            variant="peach"
            icon="alert"
            title="Error al procesar el archivo"
            body={errorAccion}
          />
        ) : null}

        <View style={styles.actionsColumn}>
          <View style={styles.actionsRow}>
            <AdsButton
              title="Guardar"
              variant="secondary"
              compact
              leftIcon="download"
              loading={ocupado}
              onPress={handleGuardar}
              style={styles.flexButton}
              testID="vista-previa-btn-guardar"
            />
            <AdsButton
              title="Compartir"
              variant="primary"
              compact
              leftIcon="share"
              loading={ocupado}
              onPress={handleCompartir}
              style={styles.flexButton}
              testID="vista-previa-btn-compartir"
            />
          </View>

          <AdsButton
            title={
              resultado.protegidoConContrasena
                ? 'Descifrar y abrir PDF'
                : 'Abrir en visor del dispositivo'
            }
            variant="secondary"
            leftIcon={resultado.protegidoConContrasena ? 'lock' : 'file'}
            loading={ocupado}
            onPress={handleAbrirVisor}
            testID="vista-previa-btn-abrir"
          />

          {onNuevoReporte ? (
            <AdsButton
              title="Generar otro reporte"
              variant="secondary"
              onPress={onNuevoReporte}
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Modal para descifrar archivo .adspdf con la contraseña */}
      <Modal
        visible={unlockModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUnlockModalVisible(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalKeyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setUnlockModalVisible(false)}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={[
                styles.modalCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[AdsTypography.section, { color: colors.ink }]}>
                Desbloquear reporte (.adspdf)
              </Text>
              <Text style={[AdsTypography.body, { color: colors.muted }]}>
                Ingresa la contraseña definida al generar este reporte para abrir el PDF en tu visor.
              </Text>

              <AdsField
                label="Contraseña"
                required
                secureTextEntry
                leftIcon="lock"
                maxLength={LIMITES_TEXTO.contrasena}
                value={passwordUnlock}
                onChangeText={(txt) => {
                  setPasswordUnlock(txt);
                  setErrorUnlock(null);
                }}
                error={errorUnlock}
                placeholder="Contraseña del reporte"
              />

              <View style={styles.actionsRow}>
                <AdsButton
                  title="Cancelar"
                  variant="secondary"
                  compact
                  onPress={() => setUnlockModalVisible(false)}
                  style={styles.flexButton}
                />
                <AdsButton
                  title="Abrir PDF"
                  variant="primary"
                  compact
                  loading={ocupado}
                  onPress={handleConfirmarUnlock}
                  style={styles.flexButton}
                />
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: AdsSpacing.xl,
    gap: AdsSpacing.lg,
    paddingBottom: AdsSpacing.xxl,
  },
  metaCard: {
    gap: AdsSpacing.sm,
  },
  metaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AdsSpacing.md,
  },
  fileIconTile: {
    width: 44,
    height: 44,
    borderRadius: AdsRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperPreview: {
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  paperBanner: {
    padding: AdsSpacing.lg,
    gap: 2,
  },
  paperBody: {
    padding: AdsSpacing.lg,
    gap: AdsSpacing.md,
  },
  paperInfoBox: {
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    padding: AdsSpacing.md,
    gap: 2,
  },
  paperKpiRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  paperKpi: {
    flex: 1,
    borderRadius: AdsRadius.md,
    borderWidth: 1,
    paddingVertical: AdsSpacing.sm,
    alignItems: 'center',
  },
  paperSection: {
    gap: 4,
  },
  miniRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  paperDisclaimer: {
    borderRadius: AdsRadius.md,
    padding: AdsSpacing.md,
  },
  actionsColumn: {
    gap: AdsSpacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: AdsSpacing.sm,
  },
  flexButton: {
    flex: 1,
  },
  modalKeyboard: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 32, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: AdsSpacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: AdsRadius.lg,
    borderWidth: 1,
    padding: AdsSpacing.xl,
    gap: AdsSpacing.md,
  },
});
