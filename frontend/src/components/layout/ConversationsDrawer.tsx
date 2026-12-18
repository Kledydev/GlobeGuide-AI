import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, MessagesSquare, X } from 'lucide-react'

import ConversationList from '@/components/chat/ConversationList'
import { useUiStore } from '@/stores/uiStore'

/**
 * Cajon lateral derecho con las conversaciones del usuario.
 *
 * Se abre sobre la pagina actual sin cambiar de ruta; al elegir un hilo o
 * crear uno nuevo se navega al chat integrado. Se cierra con la X, pulsando
 * el fondo, con Escape o al navegar.
 */
export default function ConversationsDrawer() {
  const navigate = useNavigate()
  const abierto = useUiStore((estado) => estado.conversationsOpen)
  const cerrar = useUiStore((estado) => estado.closeConversations)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const focoPrevio = document.activeElement as HTMLElement | null
    botonCerrar.current?.focus()
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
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
    cerrar()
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

        <div className="flex min-h-0 flex-1 flex-col px-5 pt-4 pb-4">
          <ConversationList onNavigate={cerrarPanel} />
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
