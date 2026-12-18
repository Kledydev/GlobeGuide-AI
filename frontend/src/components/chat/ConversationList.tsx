import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { MapPin, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react'

import {
  useConversations,
  useDeleteConversation,
  useRenameConversation,
} from '@/hooks/useConversations'
import { useDestinationStore } from '@/stores/destinationStore'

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

interface ConversationListProps {
  /**
   * Se invoca al elegir un hilo o crear uno nuevo, antes de navegar.
   * El cajon lateral lo usa para cerrarse; la vista de chat no lo necesita.
   */
  onNavigate?: () => void
  className?: string
}

/**
 * Lista de conversaciones del usuario con acciones de crear, renombrar y
 * borrar. Se reutiliza en el cajon lateral y en el panel izquierdo del chat.
 *
 * Elegir un hilo navega a `/chat?conversacion=<id>`: si ya estamos en el chat,
 * React Router solo actualiza el parametro y el mensaje aparece en el mismo
 * panel sin recargar la pagina ni romper el diseno.
 */
export default function ConversationList({
  onNavigate,
  className = '',
}: ConversationListProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const destino = useDestinationStore((estado) => estado.destination)

  const { data: conversaciones, isLoading: cargando } = useConversations()
  const eliminar = useDeleteConversation()
  const renombrar = useRenameConversation()

  const [aviso, setAviso] = useState<string | null>(null)

  const enChat = location.pathname === '/chat'
  const conversacionActualId = enChat
    ? new URLSearchParams(location.search).get('conversacion')
    : null

  function abrirConversacion(id: string) {
    setAviso(null)
    onNavigate?.()
    navigate(`/chat?conversacion=${encodeURIComponent(id)}`)
  }

  function nuevaConversacion() {
    setAviso(null)
    onNavigate?.()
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
      if (enChat && conversacionActualId === id) {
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
    <div className={`flex min-h-0 flex-1 flex-col ${className}`}>
      <button
        type="button"
        onClick={nuevaConversacion}
        className="bg-globe-600 hover:bg-globe-700 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white transition-colors"
      >
        <MessageSquarePlus className="size-4" aria-hidden="true" />
        Nueva conversacion
      </button>

      {aviso && (
        <p className="mt-3 rounded-xl bg-red-100 px-3 py-2 text-xs text-red-800">{aviso}</p>
      )}

      <div className="scrollbar-thin mt-3 min-h-0 flex-1 overflow-y-auto pr-0.5">
        {cargando && (
          <p className="text-globe-500 px-1 py-3 text-sm">Cargando historial...</p>
        )}

        {!cargando && (conversaciones?.length ?? 0) === 0 && (
          <div className="border-globe-900/15 bg-globe-50/50 rounded-2xl border border-dashed px-4 py-6 text-center">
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
                    aria-current={activa ? 'true' : undefined}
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
                        · {fechaRelativa(conversacion.last_message_at ?? conversacion.updated_at)}
                      </span>
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        void renombrarConversacion(conversacion.id, conversacion.title)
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
    </div>
  )
}
