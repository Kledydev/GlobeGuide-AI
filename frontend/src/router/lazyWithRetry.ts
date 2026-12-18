import { lazy, type ComponentType } from 'react'

const CLAVE_RECARGA = 'globeguide:recarga-por-chunk'
const VENTANA_RECARGA_MS = 15_000

/**
 * Mensajes que emiten los navegadores cuando un chunk con hash de una version
 * anterior ya no existe en el servidor tras un despliegue nuevo.
 */
const ERROR_CHUNK =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i

let recargando = false

function esErrorDeCargaDeChunk(error: unknown): boolean {
  return error instanceof Error && ERROR_CHUNK.test(error.message)
}

function yaSeRecargoRecientemente(): boolean {
  try {
    const ultima = Number(window.sessionStorage.getItem(CLAVE_RECARGA) ?? '0')
    return Date.now() - ultima < VENTANA_RECARGA_MS
  } catch {
    return false
  }
}

function marcarRecarga(): void {
  try {
    window.sessionStorage.setItem(CLAVE_RECARGA, String(Date.now()))
  } catch {
    // Si el navegador bloquea sessionStorage, la recarga unica sigue siendo segura.
  }
}

/**
 * Carga diferida tolerante a despliegues nuevos.
 *
 * Cada compilacion cambia el hash de los chunks. Una pestana abierta con la
 * version anterior pide el chunk antiguo al abrir una ruta diferida y recibe
 * un error de modulo dinamico. En ese caso se recarga una sola vez para
 * obtener el index.html actual; si el fallo persiste, el error se propaga al
 * limite de ruta para mostrar una salida amigable en lugar de la pantalla
 * generica de React Router.
 */
export function lazyWithRetry(
  importar: () => Promise<{ default: ComponentType }>,
) {
  return lazy(async () => {
    try {
      return await importar()
    } catch (error) {
      if (esErrorDeCargaDeChunk(error) && !yaSeRecargoRecientemente()) {
        if (!recargando) {
          recargando = true
          marcarRecarga()
          window.location.reload()
        }
        // Mantiene el Suspense activo mientras el navegador recarga.
        return new Promise<never>(() => {})
      }
      throw error
    }
  })
}
