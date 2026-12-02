import { NavigationContext } from '@react-navigation/native';
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AdsDialog } from '../components/AdsDialog';

export interface UseUnsavedChangesGuardOptions {
  hasUnsavedChanges: boolean;
  isSaving?: boolean;
}

export interface UseUnsavedChangesGuardResult {
  dialogVisible: boolean;
  requestExit: (fallbackExit?: () => void) => void;
  confirmDiscard: () => void;
  cancelDiscard: () => void;
  allowNextExit: () => void;
}

/**
 * Protege formularios ante salidas accidentales (botón Back nativo, cabecera o Cancelar)
 * cuando existen cambios sin guardar, mostrando una confirmación uniforme con AdsDialog.
 */
export function useUnsavedChangesGuard({
  hasUnsavedChanges,
  isSaving = false,
}: UseUnsavedChangesGuardOptions): UseUnsavedChangesGuardResult {
  const navigation = useContext(NavigationContext);
  const [dialogVisible, setDialogVisible] = useState(false);
  const allowExitRef = useRef(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const hasChangesRef = useRef(hasUnsavedChanges);
  const isSavingRef = useRef(isSaving);

  hasChangesRef.current = hasUnsavedChanges;
  isSavingRef.current = isSaving;

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      return undefined;
    }

    return navigation.addListener(
      'beforeRemove',
      (e: { preventDefault: () => void; data?: { action?: unknown } }) => {
        if (allowExitRef.current || isSavingRef.current || !hasChangesRef.current) {
          return;
        }
        e.preventDefault();
        pendingActionRef.current = () => {
          if (e.data?.action && typeof navigation.dispatch === 'function') {
            navigation.dispatch(e.data.action as never);
          }
        };
        setDialogVisible(true);
      }
    );
  }, [navigation]);

  const requestExit = useCallback((fallbackExit?: () => void) => {
    if (allowExitRef.current || isSavingRef.current || !hasChangesRef.current) {
      fallbackExit?.();
      return;
    }
    pendingActionRef.current = fallbackExit ?? null;
    setDialogVisible(true);
  }, []);

  const confirmDiscard = useCallback(() => {
    allowExitRef.current = true;
    setDialogVisible(false);
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    action?.();
  }, []);

  const cancelDiscard = useCallback(() => {
    pendingActionRef.current = null;
    setDialogVisible(false);
  }, []);

  const allowNextExit = useCallback(() => {
    allowExitRef.current = true;
  }, []);

  return {
    dialogVisible,
    requestExit,
    confirmDiscard,
    cancelDiscard,
    allowNextExit,
  };
}

export function UnsavedChangesDialog({
  visible,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AdsDialog
      visible={visible}
      variant="destructive"
      icon="alert"
      title="¿Salir sin guardar?"
      message="Los cambios de este formulario todavía no están guardados."
      confirmLabel="Salir sin guardar"
      cancelLabel="Seguir editando"
      onConfirm={onConfirm}
      onCancel={onCancel}
      testID="unsaved-changes-dialog"
    />
  );
}
