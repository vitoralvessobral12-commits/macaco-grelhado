import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { lerToken } from '../api'
import type { Acesso } from '../api'

// Sem login, manda para a tela de login daquele acesso e, depois de entrar, volta para a tela pedida.
export function RotaProtegida({ children, acesso = 'painel' }: { children: ReactNode; acesso?: Acesso }) {
  const { pathname } = useLocation()
  if (!lerToken(acesso)) return <Navigate to={acesso === 'dashboard' ? '/dashboard/login' : '/login'} state={{ voltarPara: pathname }} replace />
  return children
}
