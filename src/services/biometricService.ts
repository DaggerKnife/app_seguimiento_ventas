import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

export interface BiometricAuthResult {
  ok: boolean;
  cancelled?: boolean;
  message?: string;
}

/**
 * Verifica si el dispositivo tiene algún método de bloqueo configurado
 * (huella, reconocimiento facial, PIN, patrón o contraseña del sistema).
 */
export async function isDeviceSecurityAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await NativeBiometric.isAvailable({ useFallback: true });
    return Boolean(res.isAvailable);
  } catch {
    return false;
  }
}

/**
 * Solicita desbloqueo usando BiometricPrompt nativo de Android con fallback
 * automático al PIN, patrón o contraseña configurada en el dispositivo.
 */
export async function authenticateWithDeviceSecurity(): Promise<BiometricAuthResult> {
  if (!Capacitor.isNativePlatform()) {
    return { ok: true };
  }

  try {
    await NativeBiometric.verifyIdentity({
      title: 'Desbloquear Mis Ventas',
      subtitle: 'Usa tu huella, rostro o clave del dispositivo',
      description: 'Confirma tu identidad para acceder a tus ventas e insumos.',
      useFallback: true,
      maxAttempts: 5,
    });
    return { ok: true };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err || '');
    const lower = rawMsg.toLowerCase();
    const cancelled =
      lower.includes('cancel') || lower.includes('user_cancel') || lower.includes('16');
    return {
      ok: false,
      cancelled,
      message: cancelled
        ? 'Desbloqueo cancelado. Toca "Desbloquear" para intentarlo nuevamente.'
        : 'No se pudo verificar tu identidad. Intenta nuevamente con tu huella o clave.',
    };
  }
}
