import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { MapPin, MessageSquarePlus, MessagesSquare, Send, Square } from 'lucide-react'

import ConversationList from '@/components/chat/ConversationList'
import AppShell from '@/components/layout/AppShell'
import {
  useConversations,
  useConversation,
  useCreateConversation,
  useSendMessage,
} from '@/hooks/useConversations'
import { useDestinationStore } from '@/stores/destinationStore'
import { useUiStore } from '@/stores/uiStore'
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
 * La vista integra la lista de conversaciones a la izquierda y el panel de
 * chat a la derecha dentro de AppShell. Elegir un hilo solo cambia el
 * parametro `conversacion` y el historial aparece en el mismo panel.
 *
 * El destino activo es obligatorio antes de conversar. Si una conversacion
 * no lo tiene, se muestra un panel para elegirlo y se actualiza en el
 * backend con `PATCH /conversations/{id}/destination`.
 */
export default function AgentChat() {
  const destino = useDestinationStore((estado) => estado.destination)
  const setDestination = useDestinationStore((estado) => estado.setDestination)
  const clearDestination = useDestinationStore((estado) => estado.clear)
  const abrirConversaciones = useUiStore((estado) => estado.openConversations)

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

  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<{ hilo: string; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [contenidoCreando, setContenidoCreando] = useState<string | null>(null)
  const [canceladoEn, setCanceladoEn] = useState<string | null>(null)
  const controladorRef = useRef<AbortController | null>(null)
  const envioIdRef = useRef(0)
  const hiloEnvioRef = useRef<string | null>(null)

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

  // Al salir del chat se aborta cualquier respuesta en curso.
  useEffect(() => {
    return () => {
      envioIdRef.current += 1
      controladorRef.current?.abort()
    }
  }, [])

  // Si el usuario abre otro hilo mientras el agente responde, se detiene
  // el envio anterior para no mostrar su indicador en la conversacion nueva.
  useEffect(() => {
    if (!enviando || hiloEnvioRef.current === conversacionId) return
    envioIdRef.current += 1
    controladorRef.current?.abort()
    controladorRef.current = null
    setEnviando(false)
    setContenidoCreando(null)
  }, [conversacionId, esNueva, enviando])

  function nuevaConversacion() {
    envioIdRef.current += 1
    controladorRef.current?.abort()
    controladorRef.current = null
    setEnviando(false)
    setContenidoCreando(null)
    setCanceladoEn(null)
    setAviso(null)
    setTexto('')
    setParametros({ nueva: '1' }, { replace: true })
  }

  function cancelarEnvio() {
    controladorRef.current?.abort()
  }

  async function enviarTexto(valor: string) {
    const contenido = valor.trim()
    if (!contenido || controladorRef.current) return

    const destinoParaEnviar = conversacionId ? destinoConversacion : destino
    if (!destinoParaEnviar || !tieneDestino(destinoParaEnviar)) {
      setAviso({
        hilo: conversacionId ?? 'nueva',
        texto: 'Primero elige un destino para conversar con el guia.',
      })
      return
    }

    setTexto('')
    setAviso(null)
    setCanceladoEn(null)

    const miEnvio = envioIdRef.current + 1
    envioIdRef.current = miEnvio
    const controlador = new AbortController()
    controladorRef.current = controlador
    hiloEnvioRef.current = conversacionId
    setEnviando(true)

    let idConversacion = conversacionId
    try {
      if (!idConversacion) {
        setContenidoCreando(contenido)
        const conversacion = await crear.mutateAsync({
          country_code: destinoParaEnviar.country_code ?? undefined,
          country: destinoParaEnviar.country ?? undefined,
          region: destinoParaEnviar.region ?? undefined,
          city: destinoParaEnviar.city ?? undefined,
          signal: controlador.signal,
        })
        if (envioIdRef.current !== miEnvio) return
        idConversacion = conversacion.id
        hiloEnvioRef.current = conversacion.id
        setParametros({ conversacion: conversacion.id }, { replace: true })
      }
      await enviar.mutateAsync({
        conversationId: idConversacion,
        content: contenido,
        signal: controlador.signal,
      })
    } catch (error) {
      if (envioIdRef.current !== miEnvio) return
      if (axios.isCancel(error)) {
        if (!idConversacion) {
          // Se cancelo antes de crear el hilo: devolver el texto al campo.
          setTexto((actual) => actual || contenido)
        } else {
          setCanceladoEn(idConversacion)
        }
      } else {
        setAviso({
          hilo: idConversacion ?? 'nueva',
          texto:
            error instanceof Error
              ? error.message
              : 'El agente no pudo responder. Intenta de nuevo.',
        })
      }
    } finally {
      if (envioIdRef.current === miEnvio) {
        controladorRef.current = null
        hiloEnvioRef.current = null
        setEnviando(false)
        setContenidoCreando(null)
      }
    }
  }

  const mensajes = detalle?.messages ?? []
  const claveHilo = conversacionId ?? 'nueva'
  const avisoVisible = aviso?.hilo === claveHilo ? aviso.texto : null
  const canceladoVisible = canceladoEn === claveHilo
  const hayMensajeOptimista = mensajes.some((m) => m.id.startsWith('optimista-'))
  const mostrarMensajeCreando = Boolean(contenidoCreando) && !hayMensajeOptimista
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

  const acciones = (
    <>
      <button
        type="button"
        onClick={abrirConversaciones}
        aria-haspopup="dialog"
        className="border-globe-900/15 bg-white text-globe-800 hover:bg-globe-50 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors lg:hidden"
      >
        <MessagesSquare className="size-4 text-globe-500" aria-hidden="true" />
        Historial
      </button>
      <Link
        to={enlaceDestino}
        className="border-globe-900/15 bg-white text-globe-800 hover:bg-globe-50 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors"
      >
        <MapPin className="size-4 text-globe-500" aria-hidden="true" />
        Cambiar destino
      </Link>
      <button
        type="button"
        onClick={() => nuevaConversacion()}
        className="bg-globe-900 hover:bg-globe-800 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-white transition-colors"
      >
        <MessageSquarePlus className="size-4" aria-hidden="true" />
        Nueva conversacion
      </button>
    </>
  )

  return (
    <AppShell
      title="Agente turistico"
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-4 text-globe-500" aria-hidden="true" />
          {textoDestino}
        </span>
      }
      actions={acciones}
    >
      <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
        {/* --- Lista de hilos, integrada al diseno del panel --- */}
        <aside className="border-globe-900/10 hidden min-h-0 flex-col rounded-2xl border bg-white p-4 shadow-sm lg:flex lg:h-[calc(100vh-14rem)] lg:min-h-[480px]">
          <div>
            <h2 className="font-display text-globe-950 text-lg font-semibold tracking-tight">
              Conversaciones
            </h2>
            <p className="text-globe-500 mt-0.5 text-xs">
              Elige un hilo y sigue donde lo dejaste.
            </p>
          </div>
          <ConversationList className="mt-3" />
        </aside>

        {/* --- Panel de chat --- */}
        <section className="bg-white/80 border-globe-900/10 flex h-[calc(100dvh-22rem)] min-h-[420px] flex-col gap-4 rounded-2xl border p-4 shadow-sm md:h-[calc(100vh-16rem)] md:min-h-[460px] md:p-5 lg:h-[calc(100vh-14rem)] lg:min-h-[480px]">
          {conversacionId && errorHistorial && !cargandoHistorial ? (
            <div className="m-auto max-w-md px-4 text-center">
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
            <div className="bg-white/70 text-globe-600 m-auto rounded-2xl px-5 py-4 text-sm">
              Recuperando la conversacion...
            </div>
          ) : esperandoDestino ? (
            <div className="m-auto flex max-w-md flex-col items-center px-4 text-center">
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
              <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto pr-1">
                {mensajes.length === 0 && !enviando && (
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
                          disabled={enviando}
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

                {mostrarMensajeCreando && contenidoCreando && (
                  <div className="flex justify-end">
                    <div className="bg-globe-600 max-w-[85%] rounded-2xl rounded-br-sm px-4 py-3 text-white">
                      {contenidoCreando}
                    </div>
                  </div>
                )}

                {enviando && (
                  <div
                    role="status"
                    className="bg-white/80 text-globe-700 inline-flex items-center gap-3 rounded-2xl px-5 py-4 text-sm shadow-sm"
                  >
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="bg-globe-400 size-1.5 animate-bounce rounded-full [animation-delay:-0.3s] motion-reduce:animate-none" />
                      <span className="bg-globe-400 size-1.5 animate-bounce rounded-full [animation-delay:-0.15s] motion-reduce:animate-none" />
                      <span className="bg-globe-400 size-1.5 animate-bounce rounded-full motion-reduce:animate-none" />
                    </span>
                    <span>GlobeGuide esta pensando y consultando sus fuentes...</span>
                  </div>
                )}

                {canceladoVisible && (
                  <p role="status" className="text-globe-500 px-1 text-xs">
                    Respuesta cancelada. Puedes escribir otra pregunta.
                  </p>
                )}

                {avisoVisible && (
                  <div className="rounded-xl bg-red-100 px-4 py-3 text-sm text-red-800">
                    {avisoVisible}
                  </div>
                )}
              </div>

              <form
                onSubmit={(evento) => {
                  evento.preventDefault()
                  void enviarTexto(texto)
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  value={texto}
                  onChange={(evento) => setTexto(evento.target.value)}
                  placeholder="Escribe tu pregunta al guia turistico..."
                  className="bg-white focus:ring-globe-500 flex-1 rounded-xl px-4 py-3 shadow-sm focus:ring-2 focus:outline-none"
                />
                {enviando ? (
                  <button
                    type="button"
                    onClick={cancelarEnvio}
                    aria-label="Detener respuesta"
                    title="Detener respuesta"
                    className="bg-globe-900 hover:bg-globe-800 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 font-medium text-white transition-colors"
                  >
                    <Square className="size-4 fill-current" aria-hidden="true" />
                    <span className="hidden sm:inline">Detener</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!texto.trim()}
                    className="bg-globe-600 hover:bg-globe-700 disabled:opacity-50 flex items-center gap-2 rounded-xl px-5 py-3 font-medium text-white transition-colors"
                  >
                    <Send className="size-4" />
                    <span className="hidden sm:inline">Enviar</span>
                  </button>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </AppShell>
  )
}
