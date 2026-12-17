import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { MessageSquarePlus, Pencil, Send, Trash2, MapPin } from 'lucide-react'

import {
  useConversations,
  useConversation,
  useCreateConversation,
  useDeleteConversation,
  useRenameConversation,
  useSendMessage,
} from '@/hooks/useConversations'
import { useDestinationStore } from '@/stores/destinationStore'
import type { Destination, Message, MessageSource } from '@/types/api'

const PREGUNTAS_SUGERIDAS = [
  '¿Qué tiempo hace hoy aquí?',
  '¿Qué lugares turísticos puedo visitar en esta ciudad?',
  '¿Qué platos típicos debería probar?',
  '¿Qué puedo hacer durante tres días?',
]

const ETIQUETA_FUENTE: Record<MessageSource['kind'], string> = {
  rag: 'Documento',
  tool: 'Herramienta',
  general: 'General',
}

function tieneDestino(destino: Destination): boolean {
  return Boolean(
    destino.country_code || destino.country || destino.region || destino.city,
  )
}

function mismoDestino(a: Destination, b: Destination): boolean {
  return (
    a.country_code === b.country_code &&
    a.country === b.country &&
    a.region === b.region &&
    a.city === b.city
  )
}

function etiquetaDestino(destino: Destination): string | null {
  return destino.city ?? destino.region ?? destino.country ?? null
}

function textoAlcance(mensaje: Message): string | null {
  const rastro = mensaje.tool_trace
  if (!rastro) return null
  const etiqueta = rastro['scope_label']
  return typeof etiqueta === 'string' && etiqueta ? etiqueta : null
}

function Fuentes({ fuentes }: { fuentes: MessageSource[] }) {
  if (fuentes.length === 0) return null

  return (
    <details className="mt-4">
      <summary className="text-globe-600 cursor-pointer text-xs font-semibold tracking-wide uppercase">
        Fuentes ({fuentes.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {fuentes.map((fuente, indice) => (
          <li
            key={`${fuente.title}-${indice}`}
            className="bg-globe-50 text-globe-700 rounded-lg px-3 py-2 text-xs"
          >
            <span className="bg-globe-200 text-globe-800 mr-2 rounded px-1.5 py-0.5 font-semibold">
              {ETIQUETA_FUENTE[fuente.kind] ?? fuente.kind}
            </span>
            {fuente.url ? (
              <a
                href={fuente.url}
                target="_blank"
                rel="noreferrer"
                className="text-globe-700 font-medium underline"
              >
                {fuente.title}
              </a>
            ) : (
              <span className="text-globe-800 font-medium">{fuente.title}</span>
            )}
            {fuente.location && <span> · {fuente.location}</span>}
            {typeof fuente.similarity === 'number' && (
              <span> · similitud {fuente.similarity.toFixed(2)}</span>
            )}
            {fuente.tool_name && <span> · {fuente.tool_name}</span>}
            {fuente.detail && (
              <p className="text-globe-500 mt-1 line-clamp-3">{fuente.detail}</p>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

function BurbujaAgente({ mensaje }: { mensaje: Message }) {
  const alcance = textoAlcance(mensaje)
  return (
    <div className="bg-white rounded-2xl px-5 py-4 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="text-globe-600 text-xs font-semibold tracking-wide uppercase">
          GlobeGuide
        </p>
        {alcance && (
          <span className="bg-globe-100 text-globe-700 rounded-full px-2 py-0.5 text-[11px]">
            alcance: {alcance}
          </span>
        )}
      </div>
      <div className="text-globe-900 leading-relaxed">
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
            ul: ({ children }) => (
              <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
            ),
            ol: ({ children }) => (
              <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
            ),
            strong: ({ children }) => (
              <strong className="text-globe-900 font-semibold">{children}</strong>
            ),
            a: ({ children, href }) => (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-globe-600 hover:text-globe-800 underline"
              >
                {children}
              </a>
            ),
          }}
        >
          {mensaje.content}
        </Markdown>
      </div>
      <Fuentes fuentes={mensaje.sources} />
    </div>
  )
}

/**
 * Chat persistente con el agente turistico.
 *
 * La conversacion y su `thread_id` viven en el backend: al recargar la
 * pagina se recupera el historial y la memoria del agente. Las fuentes de
 * cada respuesta (documento RAG, herramienta externa o recomendacion) se
 * despliegan bajo el mensaje.
 *
 * El destino activo es obligatorio antes de conversar. Si una conversacion
 * no lo tiene, se muestra un panel para elegirlo y se actualiza en el
 * backend con `PATCH /conversations/{id}/destination`.
 */
export default function AgentChat() {
  const destino = useDestinationStore((estado) => estado.destination)
  const setDestination = useDestinationStore((estado) => estado.setDestination)
  const clearDestination = useDestinationStore((estado) => estado.clear)

  const [parametros, setParametros] = useSearchParams()
  const conversacionId = parametros.get('conversacion')
  const esNueva = parametros.get('nueva') === '1'

  const { data: conversaciones, isLoading: cargandoLista } = useConversations()
  const {
    data: detalle,
    isLoading: cargandoHistorial,
    isError: errorHistorial,
  } = useConversation(conversacionId)

  const crear = useCreateConversation()
  const enviar = useSendMessage()
  const eliminar = useDeleteConversation()
  const renombrar = useRenameConversation()

  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)

  const conversacionActiva = detalle?.conversation
  const destinoConversacion: Destination | null = conversacionActiva
    ? {
        country_code: conversacionActiva.country_code,
        country: conversacionActiva.country,
        region: conversacionActiva.region,
        city: conversacionActiva.city,
      }
    : null

  // Sin `conversacion` ni `nueva` se abre el hilo mas reciente. Con `nueva=1`
  // se respeta el borrador vacio hasta que se envia la primera pregunta.
  useEffect(() => {
    if (!conversaciones || conversacionId || esNueva) return
    const primera = conversaciones[0]
    if (primera) {
      setParametros({ conversacion: primera.id }, { replace: true })
    }
  }, [conversaciones, conversacionId, esNueva, setParametros])

  // La conversacion es la fuente de verdad de su destino. Al abrir un hilo
  // se sincroniza el store para que el encabezado, las nuevas preguntas y
  // el siguiente hilo partan del mismo lugar. Si el hilo no tiene destino
  // se limpia el store para no arrastrar el de otra conversacion.
  useEffect(() => {
    if (!conversacionActiva) return
    const guardado: Destination = {
      country_code: conversacionActiva.country_code,
      country: conversacionActiva.country,
      region: conversacionActiva.region,
      city: conversacionActiva.city,
    }
    if (!tieneDestino(guardado)) {
      if (tieneDestino(destino)) clearDestination()
      return
    }
    if (!mismoDestino(destino, guardado)) {
      setDestination(guardado)
    }
  }, [conversacionActiva, destino, setDestination, clearDestination])

  function seleccionarConversacion(id: string) {
    setAviso(null)
    setParametros({ conversacion: id }, { replace: true })
  }

  function nuevaConversacion() {
    setAviso(null)
    setTexto('')
    setParametros({ nueva: '1' }, { replace: true })
  }

  async function enviarTexto(valor: string) {
    const contenido = valor.trim()
    if (!contenido || enviar.isPending) return

    const destinoParaEnviar = conversacionId ? destinoConversacion : destino
    if (!destinoParaEnviar || !tieneDestino(destinoParaEnviar)) {
      setAviso('Primero elige un destino para conversar con el guia.')
      return
    }

    setTexto('')
    setAviso(null)

    try {
      let idConversacion = conversacionId
      if (!idConversacion) {
        const conversacion = await crear.mutateAsync({
          country_code: destinoParaEnviar.country_code ?? undefined,
          country: destinoParaEnviar.country ?? undefined,
          region: destinoParaEnviar.region ?? undefined,
          city: destinoParaEnviar.city ?? undefined,
        })
        idConversacion = conversacion.id
        setParametros({ conversacion: conversacion.id }, { replace: true })
      }
      await enviar.mutateAsync({ conversationId: idConversacion, content: contenido })
    } catch (error) {
      setAviso(
        error instanceof Error
          ? error.message
          : 'El agente no pudo responder. Intenta de nuevo.',
      )
    }
  }

  async function borrarConversacion(id: string) {
    if (!window.confirm('¿Borrar esta conversacion y su memoria?')) return
    setAviso(null)
    try {
      await eliminar.mutateAsync(id)
      if (conversacionId === id) {
        setParametros({ nueva: '1' }, { replace: true })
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
    try {
      await renombrar.mutateAsync({ id, title: nuevo })
    } catch {
      setAviso('No se pudo renombrar la conversacion.')
    }
  }

  const mensajes = detalle?.messages ?? []
  const enlaceDestino = conversacionId
    ? `/destinos?conversacion=${conversacionId}`
    : '/destinos?nueva=1'

  const esperandoSeleccionInicial =
    !conversacionId &&
    !esNueva &&
    (cargandoLista || (conversaciones?.length ?? 0) > 0)
  const cargandoConversacion =
    (Boolean(conversacionId) && cargandoHistorial && !detalle) ||
    esperandoSeleccionInicial

  const destinoDelChat: Destination | null = conversacionId
    ? destinoConversacion
    : destino
  const destinoListo = destinoDelChat ? tieneDestino(destinoDelChat) : false
  const esperandoDestino =
    !errorHistorial && !cargandoConversacion && !destinoListo

  const textoDestino = cargandoConversacion
    ? 'Cargando destino...'
    : destinoListo && destinoDelChat
      ? etiquetaDestino(destinoDelChat)
      : 'Sin destino seleccionado'

  return (
    <div className="bg-hero-gradient min-h-screen px-3 py-6 md:px-6">
      <div className="mx-auto grid w-full max-w-6xl gap-4 md:grid-cols-[260px_1fr]">
        {/* --- Barra lateral de conversaciones --- */}
        <aside className="bg-white/80 rounded-2xl p-3 shadow-sm">
          <button
            onClick={() => nuevaConversacion()}
            className="bg-globe-600 hover:bg-globe-700 mb-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-white transition-colors"
          >
            <MessageSquarePlus className="size-4" />
            Nueva conversacion
          </button>

          {cargandoLista && (
            <p className="text-globe-500 px-2 py-3 text-sm">Cargando historial...</p>
          )}

          {!cargandoLista && (conversaciones?.length ?? 0) === 0 && (
            <p className="text-globe-500 px-2 py-3 text-sm">
              Aun no tienes conversaciones. Escribe tu primera pregunta.
            </p>
          )}

          <ul className="max-h-[55vh] space-y-1 overflow-y-auto md:max-h-[70vh]">
            {conversaciones?.map((conversacion) => (
              <li key={conversacion.id} className="group flex items-center gap-1">
                <button
                  onClick={() => seleccionarConversacion(conversacion.id)}
                  className={`flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                    conversacion.id === conversacionId
                      ? 'bg-globe-100 text-globe-900 font-medium'
                      : 'text-globe-700 hover:bg-globe-50'
                  }`}
                  title={conversacion.title}
                >
                  {conversacion.title}
                </button>
                <button
                  onClick={() =>
                    void renombrarConversacion(conversacion.id, conversacion.title)
                  }
                  className="text-globe-400 hover:text-globe-700 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label="Renombrar conversacion"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  onClick={() => void borrarConversacion(conversacion.id)}
                  className="text-globe-400 hover:text-red-600 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label="Borrar conversacion"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* --- Panel de chat --- */}
        <section className="flex min-h-[75vh] flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-globe-900 text-2xl font-bold">Agente turistico</h1>
              <p className="text-globe-600 mt-0.5 flex items-center gap-1 text-sm">
                <MapPin className="size-4" />
                {textoDestino}
                {!cargandoConversacion && (
                  <Link to={enlaceDestino} className="text-globe-600 ml-1 underline">
                    cambiar
                  </Link>
                )}
              </p>
            </div>
            <Link
              to="/dashboard"
              className="text-globe-600 hover:text-globe-800 text-sm underline"
            >
              Volver al panel
            </Link>
          </header>

          {conversacionId && errorHistorial && !cargandoHistorial ? (
            <div className="bg-white rounded-2xl px-6 py-10 text-center shadow-sm">
              <p className="text-globe-800 font-medium">
                No se pudo abrir esta conversacion.
              </p>
              <p className="text-globe-600 mt-1 text-sm">
                Puede que ya no exista o que pertenezca a otra cuenta.
              </p>
              <button
                onClick={() => nuevaConversacion()}
                className="bg-globe-600 hover:bg-globe-700 mt-4 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Iniciar una nueva conversacion
              </button>
            </div>
          ) : cargandoConversacion ? (
            <div className="bg-white/70 rounded-2xl px-5 py-6">
              <p className="text-globe-600 text-sm">
                Recuperando la conversacion...
              </p>
            </div>
          ) : esperandoDestino ? (
            <div className="bg-white flex flex-1 flex-col items-center justify-center rounded-2xl px-6 py-10 text-center shadow-sm">
              <span className="bg-globe-100 text-globe-700 mb-4 grid size-12 place-items-center rounded-full">
                <MapPin className="size-6" aria-hidden="true" />
              </span>
              <h2 className="text-globe-900 text-xl font-semibold">
                Primero elige tu destino
              </h2>
              <p className="text-globe-600 mt-2 max-w-md text-sm leading-relaxed">
                Para consultar el clima, los lugares y las guias de la base de
                conocimientos, el agente necesita saber en que ciudad o pais te
                encuentras. Elige un destino y vuelve al chat.
              </p>
              <Link
                to={enlaceDestino}
                className="bg-globe-600 hover:bg-globe-700 mt-5 rounded-full px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Elegir destino
              </Link>
              <Link
                to="/dashboard"
                className="text-globe-600 hover:text-globe-800 mt-3 text-sm underline"
              >
                Volver al panel
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                {mensajes.length === 0 && (
                  <div className="bg-white/70 rounded-2xl px-5 py-6">
                    <p className="text-globe-800 font-medium">
                      Pregunta lo que quieras sobre tu destino.
                    </p>
                    <p className="text-globe-600 mt-1 text-sm">
                      El agente combina la base de documentos, el clima y lugares
                      reales de Wikipedia. Cada respuesta indica sus fuentes.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {PREGUNTAS_SUGERIDAS.map((sugerencia) => (
                        <button
                          key={sugerencia}
                          onClick={() => void enviarTexto(sugerencia)}
                          disabled={enviar.isPending}
                          className="bg-globe-50 hover:bg-globe-100 text-globe-800 rounded-full px-3 py-1.5 text-sm transition-colors disabled:opacity-50"
                        >
                          {sugerencia}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {mensajes.map((mensaje) =>
                  mensaje.role === 'user' ? (
                    <div key={mensaje.id} className="flex justify-end">
                      <div className="bg-globe-600 max-w-[85%] rounded-2xl rounded-br-sm px-4 py-3 text-white">
                        {mensaje.content}
                      </div>
                    </div>
                  ) : mensaje.role === 'assistant' ? (
                    <BurbujaAgente key={mensaje.id} mensaje={mensaje} />
                  ) : null,
                )}

                {enviar.isPending && (
                  <div className="bg-white/70 text-globe-700 rounded-2xl px-5 py-4 text-sm">
                    El guia esta consultando sus fuentes...
                  </div>
                )}

                {aviso && (
                  <div className="rounded-xl bg-red-100 px-4 py-3 text-sm text-red-800">
                    {aviso}
                  </div>
                )}
              </div>

              <form
                onSubmit={(evento) => {
                  evento.preventDefault()
                  void enviarTexto(texto)
                }}
                className="sticky bottom-0 flex gap-2 pb-1"
              >
                <input
                  value={texto}
                  onChange={(evento) => setTexto(evento.target.value)}
                  placeholder="Escribe tu pregunta al guia turistico..."
                  disabled={enviar.isPending}
                  className="bg-white focus:ring-globe-500 flex-1 rounded-xl px-4 py-3 shadow-sm focus:ring-2 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={enviar.isPending || !texto.trim()}
                  className="bg-globe-600 hover:bg-globe-700 disabled:opacity-50 flex items-center gap-2 rounded-xl px-5 py-3 font-medium text-white transition-colors"
                >
                  <Send className="size-4" />
                  <span className="hidden sm:inline">
                    {enviar.isPending ? 'Consultando...' : 'Enviar'}
                  </span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
