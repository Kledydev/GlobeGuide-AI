/**
 * Estado global de la sesion (zustand).
 *
 * El token vive en `localStorage` para sobrevivir a un refresco de la pagina.
 * El usuario se revalida contra `/auth/me` al cargar la aplicacion, de modo
 * que un token caducado se detecta antes de mostrar la interfaz privada.
 */
import { create } from 'zustand'

import { queryClient } from '@/queryClient'
import { useDestinationStore } from '@/stores/destinationStore'
import {
  clearToken,
  fetchProfile,
  login as loginRequest,
  logout as logoutRequest,
  readToken,
  register as registerRequest,
  storeToken,
  updateProfile as updateProfileRequest,
} from '@/services/authService'
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '@/types/api'

/**
 * Descarta los datos derivados de la sesion anterior.
 *
 * La cache de consultas y el destino activo son estado en memoria del
 * navegador: si no se limpian al cambiar de cuenta, una cuenta recien creada
 * puede ver durante un instante las conversaciones o el destino del usuario
 * que estaba conectado antes.
 */
function limpiarSesionAnterior() {
  queryClient.clear()
  useDestinationStore.getState().clear()
}

interface AuthState {
  user: User | null
  token: string | null
  /** `true` mientras se revalida la sesion al cargar la aplicacion. */
  isLoading: boolean
  isAuthenticated: boolean

  login: (payload: LoginPayload) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  logout: () => Promise<void>
  /** Actualiza el nombre visible y refresca el usuario en memoria. */
  updateProfile: (fullName: string | null) => Promise<void>
  /** Revalida la sesion guardada. Se llama al montar la aplicacion. */
  restore: () => Promise<void>
  clear: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: readToken(),
  isLoading: true,
  isAuthenticated: false,

  login: async (payload) => {
    const resultado: AuthResponse = await loginRequest(payload)
    limpiarSesionAnterior()
    storeToken(resultado.access_token)
    set({
      user: resultado.user,
      token: resultado.access_token,
      isAuthenticated: true,
      isLoading: false,
    })
  },

  register: async (payload) => {
    const resultado: AuthResponse = await registerRequest(payload)
    limpiarSesionAnterior()
    storeToken(resultado.access_token)
    set({
      user: resultado.user,
      token: resultado.access_token,
      isAuthenticated: true,
      isLoading: false,
    })
  },

  logout: async () => {
    try {
      await logoutRequest()
    } finally {
      // Aunque el servidor falle, la sesion local se cierra: el token
      // puede haber caducado y no debe quedar en el navegador.
      limpiarSesionAnterior()
      clearToken()
      set({ user: null, token: null, isAuthenticated: false, isLoading: false })
    }
  },

  updateProfile: async (fullName) => {
    const user = await updateProfileRequest(fullName)
    set({ user })
  },

  restore: async () => {
    const token = readToken()
    if (!token) {
      set({ isLoading: false, isAuthenticated: false, user: null, token: null })
      return
    }

    try {
      const user = await fetchProfile()
      limpiarSesionAnterior()
      set({ user, token, isAuthenticated: true, isLoading: false })
    } catch {
      limpiarSesionAnterior()
      clearToken()
      set({ user: null, token: null, isAuthenticated: false, isLoading: false })
    }
  },

  clear: () => {
    limpiarSesionAnterior()
    clearToken()
    set({ user: null, token: null, isAuthenticated: false, isLoading: false })
  },
}))
