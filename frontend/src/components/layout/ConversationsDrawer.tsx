import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ArrowRight,
  MapPin,
  MessageSquarePlus,
  MessagesSquare,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'

import {
  useConversations,
  useDeleteConversation,
  useRenameConversation,
} from '@/hooks/useConversations'
import { useDestinationStore } from '@/stores/destinationStore'
import { useUiStore } from '@/stores/uiStore'

function fechaRelativa(iso: string): string {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: es })
}

function tieneDestino(destino: {
  country_code: string | null
  country: string | null
  region: string | null
  city: string | null
}): boolean {
  return Boolean(destino.country_code || destino.country || destino.region || destino.city)
}

/**
 * Cajon lateral derecho con las conversaciones del usuario.
 *
 * Se abre sobre la pagina actual sin cambiar de ruta; al elegir un hilo o
 * crear uno nuevo si se navega al chat. Se cierra con la X, pulsando el
 * fondo, con Escape o al navegar.
 */
export default function ConversationsDrawer() {
  const navigate = useNavigate()
  const location = useLocation()
  const abierto = useUiStore((estado) => estado.conversationsOpen)
  const cerrar = useUiStore((estado) => estado.closeConversations)
  const destino = useDestinationStore((estado) => estado.destination)

  const { data: conversaciones, isLoading: cargando } = useConversations()
  const eliminar = useDeleteConversation()
  const renombrar = useRenameConversation()

  const [aviso, setAviso] = useState<string | null>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  const conversacionActualId = new URLSearchParams(location.search).get('conversacion')

  useEffect(() => {
    if (!abierto) return
    const focoPrevio = document.activeElement as HTMLElement | null
    botonCerrar.current?.focus()
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        setAviso(null)
        cerrar()
      }
    }
    document.addEventListener('keydown', alPulsar)
    return () => {
      document.removeEventListener('keydown', alPulsar)
      document.body.style.overflow = overflowPrevio
      focoPrevio?.focus?.()
    }
  }, [abierto, cerrar])

  function cerrarPanel() {
    setAviso(null)
    cerrar()
  }

  function abrirConversacion(id: string) {
    cerrarPanel()
    navigate(`/chat?conversacion=${encodeURIComponent(id)}`)
  }

  function nuevaConversacion() {
    cerrarPanel()
    if (tieneDestino(destino)) {
      navigate('/chat?nueva=1')
    } else {
      navigate('/destinos?nueva=1')
    }
  }

  async function borrarConversacion(id: string) {
    if (!window.confirm('¿Borrar esta conversacion y su memoria?')) return
    setAviso(null)
    try {
      await eliminar.mutateAsync(id)
      if (location.pathname === '/chat' && conversacionActualId === id) {
        navigate('/chat?nueva=1', { replace: true })
      }
    } catch (error) {
      setAviso(
        error instanceof Error ? error.message : 'No se pudo borrar la conversacion.',
      )
    }
  }

  async function renombrarConversacion(id: string, actual: string) {
    const nuevo = window.prompt('Nuevo titulo de la conversacion', actual)?.trim()
    if (!nuevo || nuevo === actual) return
    setAviso(null)
    try {
      await renombrar.mutateAsync({ id, title: nuevo })
    } catch {
      setAviso('No se pudo renombrar la conversacion.')
    }
  }

  return (
    <div
      className={`fixed inset-0 z-50 ${abierto ? '' : 'pointer-events-none'}`}
      aria-hidden={!abierto}
    >
      <div
        onClick={cerrarPanel}
        className={`bg-globe-950/35 absolute inset-0 backdrop-blur-[2px] transition-opacity duration-300 ${
          abierto ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Conversaciones"
        inert={!abierto}
        className={`bg-sand-50 border-globe-900/10 absolute top-0 right-0 flex h-full w-full max-w-md flex-col border-l shadow-2xl transition-transform duration-300 ease-out ${
          abierto ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <header className="border-globe-900/10 flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="bg-globe-100 text-globe-700 grid size-10 shrink-0 place-items-center rounded-full">
              <MessagesSquare className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-globe-950 text-lg font-semibold tracking-tight">
                Conversaciones
              </h2>
              <p className="text-globe-500 mt-0.5 text-xs">
                Tus hilos guardados con el guia
              </p>
            </div>
          </div>
          <button
            ref={botonCerrar}
            type="button"
            onClick={cerrarPanel}
            aria-label="Cerrar conversaciones"
            className="text-globe-500 hover:bg-globe-100 hover:text-globe-900 rounded-full p-2 transition-colors"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div className="px-5 pt-4 pb-3">
          <button
            type="button"
            onClick={nuevaConversacion}
            className="bg-globe-600 hover:bg-globe-700 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white transition-colors"
          >
            <MessageSquarePlus className="size-4" aria-hidden="true" />
            Nueva conversacion
          </button>
        </div>

        {aviso && (
          <p className="mx-5 mb-3 rounded-xl bg-red-100 px-3 py-2 text-xs text-red-800">
            {aviso}
          </p>
        )}

        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 pb-4">
          {cargando && (
            <p className="text-globe-500 px-1 py-3 text-sm">Cargando historial...</p>
          )}

          {!cargando && (conversaciones?.length ?? 0) === 0 && (
            <div className="border-globe-900/15 bg-white/60 rounded-2xl border border-dashed px-4 py-8 text-center">
              <p className="text-globe-800 text-sm font-medium">
                Aun no tienes conversaciones.
              </p>
              <p className="text-globe-500 mt-1 text-xs">
                Elige un destino y empieza a preguntarle al guia.
              </p>
            </div>
          )}

          <ul className="space-y-2">
            {conversaciones?.map((conversacion) => {
              const lugar =
                conversacion.city ??
                conversacion.region ??
                conversacion.country ??
                'Sin destino'
              const activa = conversacion.id === conversacionActualId
              return (
                <li key={conversacion.id}>
                  <div
                    className={`group flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                      activa
                        ? 'border-globe-300 bg-globe-100/70'
                        : 'border-globe-900/5 hover:border-globe-200 hover:bg-globe-50/60 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => abrirConversacion(conversacion.id)}
                      className="min-w-0 flex-1 text-left"
                      title={conversacion.title}
                    >
                      <span className="text-globe-900 block truncate text-sm font-medium">
                        {conversacion.title}
                      </span>
                      <span className="text-globe-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" aria-hidden="true" />
                          {lugar}
                        </span>
                        <span>· {conversacion.message_count ?? 0} mensajes</span>
                        <span>
                          ·{' '}
                          {fechaRelativa(
                            conversacion.last_message_at ?? conversacion.updated_at,
                          )}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          void renombrarConversacion(
                            conversacion.id,
                            conversacion.title,
                          )
                        }
                        aria-label="Renombrar conversacion"
                        title="Renombrar"
                        className="text-globe-400 hover:bg-globe-100 hover:text-globe-700 rounded-lg p-1.5 transition-colors"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void borrarConversacion(conversacion.id)}
                        aria-label="Borrar conversacion"
                        title="Borrar"
                        className="text-globe-400 rounded-lg p-1.5 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <footer className="border-globe-900/10 bg-white/60 border-t px-5 py-3">
          <button
            type="button"
            onClick={() => {
              cerrarPanel()
              navigate('/chat')
            }}
            className="text-globe-700 hover:text-globe-900 inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
          >
            Abrir el chat completo
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </footer>
      </aside>
    </div>
  )
}
