import { NavigationContext } from '@react-navigation/native';
import { useContext, useEffect, useRef } from 'react';

/**
 * Ejecuta un callback cada vez que la pantalla vuelve a recibir foco en React Navigation.
 * Si el componente se renderiza fuera de un NavigationContainer (p. ej. pruebas aisladas),
 * no realiza ninguna suscripción y evita errores de contexto.
 */
export function useOnScreenFocus(callback: () => void): void {
  const navigation = useContext(NavigationContext);
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      return undefined;
    }
    return navigation.addListener('focus', () => {
      callbackRef.current();
    });
  }, [navigation]);
}
