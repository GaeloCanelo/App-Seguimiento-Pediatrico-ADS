/**
 * Pantalla 13 · Registrar aplicación de vacuna (CU-04 / RF-03).
 * Exige fecha obligatoria coherente y permite lote, lugar y observaciones opcionales.
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { VacunaConRegistro } from '../../../domain/services/VacunacionService';
import { hoyIso } from '../../../domain/services/ValidacionService';
import { AdsButton, AdsCard, AdsDialog, AdsHeader, AdsNotice } from '../../components';
import { useAdsTheme } from '../../theme/ThemeContext';
import { AdsTypography } from '../../theme/tokens';
import {
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../../viewmodels/VacunacionViewModel';
import { sharedStyles, VacunaFormFields, VacunaResumenCard } from './vacunaShared';

export interface RegistrarVacunaScreenProps {
  idRegistroVacuna: number;
  vacunaInicial?: VacunaConRegistro;
  onBack?: () => void;
  onCancelar?: () => void;
  onGuardado?: (actualizado: VacunaConRegistro) => void;
}

export function RegistrarVacunaScreen({
  idRegistroVacuna,
  vacunaInicial,
  onBack,
  onCancelar,
  onGuardado,
}: RegistrarVacunaScreenProps) {
  const { colors } = useAdsTheme();
  const {
    infanteActivo,
    esquemaCompleto,
    guardando,
    obtenerDetalle,
    registrarAplicacion,
  } = useVacunacionViewModel();

  const [vacuna, setVacuna] = useState<VacunaConRegistro | null>(
    vacunaInicial ??
      esquemaCompleto.find((item) => item.idRegistroVacuna === idRegistroVacuna) ??
      null
  );
  const [cargandoDetalle, setCargandoDetalle] = useState(!vacuna);
  const [fechaAplicacion, setFechaAplicacion] = useState<string>(hoyIso());
  const [lote, setLote] = useState<string>('');
  const [lugarAplicacion, setLugarAplicacion] = useState<string>('');
  const [observaciones, setObservaciones] = useState<string>('');
  const [errorFecha, setErrorFecha] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [dialogoEdadTempranaVisible, setDialogoEdadTempranaVisible] = useState<boolean>(false);

  const advertenciaEdad = vacuna
    ? vacunacionViewModel.evaluarAdvertenciaEdadRecomendada({
        fechaAplicacion,
        fechaNacimientoInfante: infanteActivo?.fechaNacimiento ?? '',
        edadRecomendadaMeses: vacuna.edadRecomendadaMeses,
      })
    : null;

  useEffect(() => {
    let mounted = true;
    if (vacuna && vacuna.idRegistroVacuna === idRegistroVacuna) {
      setCargandoDetalle(false);
      return;
    }

    setCargandoDetalle(true);
    obtenerDetalle(idRegistroVacuna)
      .then((detalle) => {
        if (mounted && detalle) {
          setVacuna(detalle);
        }
      })
      .finally(() => {
        if (mounted) {
          setCargandoDetalle(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [idRegistroVacuna, obtenerDetalle, vacuna]);

  const ejecutarGuardado = async () => {
    if (!vacuna) {
      return;
    }
    setDialogoEdadTempranaVisible(false);
    try {
      const actualizado = await registrarAplicacion({
        idRegistroVacuna: vacuna.idRegistroVacuna,
        fechaAplicacion,
        lote,
        lugarAplicacion,
        observaciones,
      });
      onGuardado?.(actualizado);
    } catch (err) {
      setErrorGeneral(
        err instanceof Error ? err.message : 'No fue posible registrar la aplicación.'
      );
    }
  };

  const manejarGuardar = async () => {
    if (!vacuna) {
      return;
    }

    const validacion = vacunacionViewModel.validarFormularioAplicacion({
      fechaAplicacion,
      fechaNacimientoInfante: infanteActivo?.fechaNacimiento ?? '',
    });

    if (!validacion.valido) {
      setErrorFecha(validacion.errores.fechaAplicacion ?? 'Fecha inválida.');
      setErrorGeneral('Verifica la fecha de aplicación antes de guardar.');
      return;
    }

    setErrorFecha(null);
    setErrorGeneral(null);

    if (advertenciaEdad) {
      setDialogoEdadTempranaVisible(true);
      return;
    }

    await ejecutarGuardado();
  };

  return (
    <KeyboardAvoidingView
      style={[sharedStyles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <AdsHeader
        title="Registrar vacuna"
        subtitle={infanteActivo ? `Expediente de ${infanteActivo.nombreCompleto}` : 'Dosis aplicada'}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={sharedStyles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {cargandoDetalle ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !vacuna ? (
          <AdsCard>
            <Text style={[AdsTypography.body, { color: colors.muted }]}>
              No se encontró la dosis seleccionada.
            </Text>
          </AdsCard>
        ) : vacuna.estado === 'Aplicada' ? (
          <AdsNotice
            variant="mint"
            icon="check"
            title="Esta dosis ya fue aplicada"
            body="Para evitar duplicados, edita el registro desde la pantalla de detalle o corrección."
          />
        ) : (
          <>
            <VacunaResumenCard vacuna={vacuna} />

            <VacunaFormFields
              fechaAplicacion={fechaAplicacion}
              onChangeFecha={(iso) => {
                setFechaAplicacion(iso);
                if (errorFecha) setErrorFecha(null);
              }}
              lote={lote}
              onChangeLote={setLote}
              lugarAplicacion={lugarAplicacion}
              onChangeLugar={setLugarAplicacion}
              observaciones={observaciones}
              onChangeObservaciones={setObservaciones}
              fechaNacimientoInfante={infanteActivo?.fechaNacimiento}
              advertenciaEdad={advertenciaEdad}
              errorFecha={errorFecha}
              errorGeneral={errorGeneral}
              disabled={guardando}
            />

            <View style={sharedStyles.buttonRow}>
              <AdsButton
                title="Cancelar"
                variant="secondary"
                compact
                onPress={onCancelar ?? onBack}
                disabled={guardando}
                style={sharedStyles.flexBtn}
              />
              <AdsButton
                title="Guardar dosis"
                compact
                leftIcon="check"
                onPress={() => void manejarGuardar()}
                loading={guardando}
                style={sharedStyles.flexBtn}
                testID="vacuna-guardar-btn"
              />
            </View>
          </>
        )}
      </ScrollView>

      <AdsDialog
        visible={dialogoEdadTempranaVisible}
        variant="confirm"
        icon="alert"
        title="¿Registrar antes de la edad recomendada?"
        message={
          advertenciaEdad
            ? `${advertenciaEdad}\n\n¿Deseas guardar el registro con esta fecha de todos modos?`
            : undefined
        }
        confirmLabel="Sí, guardar"
        cancelLabel="Revisar fecha"
        loading={guardando}
        onConfirm={() => void ejecutarGuardado()}
        onCancel={() => setDialogoEdadTempranaVisible(false)}
        testID="vacuna-edad-temprana-dialog"
      />
    </KeyboardAvoidingView>
  );
}
