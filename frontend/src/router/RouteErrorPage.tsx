import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * Salida amigable cuando una ruta no puede cargarse ni tras reintentar.
 *
 * Sustituye la pantalla de desarrollo de React Router ("Hey developer") por
 * una tarjeta coherente con el resto de la aplicacion, con recarga manual y
 * regreso al panel.
 */
export default function RouteErrorPage() {
  return (
    <div className="bg-hero-gradient flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white px-6 py-8 text-center shadow-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-amber-100 text-amber-700">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-globe-900 mt-4 text-2xl font-bold">
          No pudimos abrir esta seccion
        </h1>
        <p className="text-globe-600 mt-2 text-sm">
          Puede que la aplicacion se haya actualizado mientras la tenias abierta.
          Recarga la pagina para continuar con la version mas reciente.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-globe-600 hover:bg-globe-700 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-white transition-colors"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Recargar pagina
          </button>
          <Link
            to="/dashboard"
            className="text-globe-700 hover:bg-globe-50 inline-flex items-center rounded-xl border border-globe-200 px-5 py-2.5 text-sm font-medium transition-colors"
          >
            Ir al panel
          </Link>
        </div>
      </div>
    </div>
  )
}
