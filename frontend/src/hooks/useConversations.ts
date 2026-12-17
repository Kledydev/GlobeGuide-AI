import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createConversation,
  deleteConversation,
  fetchConversation,
  fetchConversations,
  renameConversation,
  sendMessage,
  updateConversationDestination,
} from '@/services/conversationService'
import { useAuthStore } from '@/stores/authStore'
import type {
  Conversation,
  ConversationDetail,
  CreateConversationPayload,
  Destination,
} from '@/types/api'

/**
 * Las claves incluyen el id del usuario autenticado.
 *
 * Ademas de vaciar la cache al cambiar de sesion, esto impide que una
 * respuesta tardia de la cuenta anterior se escriba en la cache de la nueva.
 */
function useUsuarioId(): string | null {
  return useAuthStore((estado) => estado.user?.id ?? null)
}

/** Conversaciones del usuario, de la mas reciente a la mas antigua. */
export function useConversations() {
  const usuarioId = useUsuarioId()
  return useQuery({
    queryKey: ['conversations', usuarioId],
    queryFn: fetchConversations,
    enabled: Boolean(usuarioId),
    staleTime: 15_000,
  })
}

/** Historial completo de una conversacion. */
export function useConversation(id: string | null) {
  const usuarioId = useUsuarioId()
  return useQuery({
    queryKey: ['conversation', usuarioId, id],
    queryFn: () => fetchConversation(id as string),
    enabled: Boolean(usuarioId && id),
    staleTime: 5_000,
  })
}

/** Crea una conversacion. */
export function useCreateConversation() {
  const cliente = useQueryClient()
  const usuarioId = useUsuarioId()
  return useMutation({
    mutationFn: (payload: CreateConversationPayload) => createConversation(payload),
    onSuccess: (conversacion) => {
      if (!usuarioId) return
      // Se inserta de inmediato en la cache para que la lista y el chat no
      // vuelvan a seleccionar una conversacion anterior mientras llega el
      // refetch. Esto evita crear un hilo duplicado al enviar la pregunta.
      cliente.setQueryData<Conversation[]>(
        ['conversations', usuarioId],
        (actual) => {
          if (!actual) return [conversacion]
          if (actual.some((c) => c.id === conversacion.id)) return actual
          return [conversacion, ...actual]
        },
      )
      cliente.setQueryData<ConversationDetail>(
        ['conversation', usuarioId, conversacion.id],
        { conversation: conversacion, messages: [] },
      )
      void cliente.invalidateQueries({
        queryKey: ['conversations', usuarioId],
      })
    },
  })
}

/** Actualiza el destino de una conversacion existente. */
export function useUpdateConversationDestination() {
  const cliente = useQueryClient()
  const usuarioId = useUsuarioId()
  return useMutation({
    mutationFn: ({
      id,
      destination,
    }: {
      id: string
      destination: Destination
    }) => updateConversationDestination(id, destination),
    onSuccess: (conversacion) => {
      if (!usuarioId) return
      cliente.setQueryData<Conversation[]>(
        ['conversations', usuarioId],
        (actual) =>
          actual?.map((c) =>
            c.id === conversacion.id ? { ...c, ...conversacion } : c,
          ),
      )
      cliente.setQueryData<ConversationDetail>(
        ['conversation', usuarioId, conversacion.id],
        (actual) =>
          actual ? { ...actual, conversation: conversacion } : actual,
      )
      void cliente.invalidateQueries({
        queryKey: ['conversations', usuarioId],
      })
      void cliente.invalidateQueries({
        queryKey: ['conversation', usuarioId, conversacion.id],
      })
    },
  })
}

/** Renombra una conversacion. */
export function useRenameConversation() {
  const cliente = useQueryClient()
  const usuarioId = useUsuarioId()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      renameConversation(id, title),
    onSuccess: () => {
      if (!usuarioId) return
      void cliente.invalidateQueries({
        queryKey: ['conversations', usuarioId],
      })
    },
  })
}

/** Borra una conversacion y su memoria persistente. */
export function useDeleteConversation() {
  const cliente = useQueryClient()
  const usuarioId = useUsuarioId()
  return useMutation({
    mutationFn: (id: string) => deleteConversation(id),
    onSuccess: (_datos, id) => {
      if (!usuarioId) return
      cliente.setQueryData<Conversation[]>(
        ['conversations', usuarioId],
        (actual) => actual?.filter((c) => c.id !== id),
      )
      cliente.removeQueries({
        queryKey: ['conversation', usuarioId, id],
      })
      void cliente.invalidateQueries({
        queryKey: ['conversations', usuarioId],
      })
    },
  })
}

/** Envia un mensaje al agente dentro de una conversacion. */
export function useSendMessage() {
  const cliente = useQueryClient()
  const usuarioId = useUsuarioId()
  return useMutation({
    mutationFn: ({
      conversationId,
      content,
    }: {
      conversationId: string
      content: string
    }) => sendMessage(conversationId, content),
    retry: 0,
    onSuccess: (datos, variables) => {
      if (!usuarioId) return
      cliente.setQueryData<ConversationDetail>(
        ['conversation', usuarioId, variables.conversationId],
        (actual) => {
          if (!actual) return actual
          if (actual.messages.some((m) => m.id === datos.message.id)) {
            return actual
          }
          return {
            ...actual,
            messages: [...actual.messages, datos.user_message, datos.message],
          }
        },
      )
      void cliente.invalidateQueries({
        queryKey: ['conversation', usuarioId, variables.conversationId],
      })
      void cliente.invalidateQueries({
        queryKey: ['conversations', usuarioId],
      })
    },
  })
}
