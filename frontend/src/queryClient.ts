import { QueryClient } from '@tanstack/react-query'

/**
 * Cache unico de TanStack Query.
 *
 * Vive en un modulo propio para que la sesion pueda vaciarlo al iniciar o
 * cerrar sesion: los datos privados de una cuenta nunca deben seguir en
 * memoria cuando entra otro usuario.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})
