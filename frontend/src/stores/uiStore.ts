import { create } from 'zustand'

interface UiState {
  conversationsOpen: boolean
  openConversations: () => void
  closeConversations: () => void
  toggleConversations: () => void
}

/**
 * Estado de paneles globales de la interfaz.
 *
 * El panel de conversaciones es un cajon lateral que se abre sobre la
 * pagina actual sin cambiar de ruta. El estado vive fuera de AppShell para
 * que cualquier pantalla (por ejemplo el boton "Ver todas" del panel) pueda
 * abrirlo.
 */
export const useUiStore = create<UiState>((set) => ({
  conversationsOpen: false,
  openConversations: () => set({ conversationsOpen: true }),
  closeConversations: () => set({ conversationsOpen: false }),
  toggleConversations: () =>
    set((estado) => ({ conversationsOpen: !estado.conversationsOpen })),
}))
