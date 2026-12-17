import { create } from 'zustand'

type Theme = 'dark' | 'light'

interface UIState {
  theme: Theme
  toggleTheme: () => void
  clienteModal: boolean
  openClienteModal: () => void
  closeClienteModal: () => void
  suiteModal: boolean
  suiteModalClienteId: number | null
  openSuiteModal: (clienteId?: number | null) => void
  closeSuiteModal: () => void
  refreshTick: number
  bumpRefresh: () => void
}

function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('light', t === 'light')
}

const saved = (localStorage.getItem('theme') as Theme) ?? 'dark'
applyTheme(saved)

export const useUIStore = create<UIState>((set, get) => ({
  theme: saved,

  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem('theme', next)
    applyTheme(next)
    set({ theme: next })
  },

  clienteModal: false,
  openClienteModal: () => set({ clienteModal: true }),
  closeClienteModal: () => set({ clienteModal: false }),

  suiteModal: false,
  suiteModalClienteId: null,
  openSuiteModal: (clienteId = null) => set({ suiteModal: true, suiteModalClienteId: clienteId }),
  closeSuiteModal: () => set({ suiteModal: false, suiteModalClienteId: null }),

  refreshTick: 0,
  bumpRefresh: () => set((s) => ({ refreshTick: s.refreshTick + 1 })),
}))
