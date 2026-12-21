import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/authContext';
import { RotaPrivada } from './components/rotaPrivada';
import { LayoutApp } from './components/layoutApp';
import { Login } from './pages/login';
import { Cadastro } from './pages/cadastros';
import { Dashboard } from './pages/Dashboard';
import { Instituicoes } from './pages/instituicoes';
import { Categorias } from './pages/categorias';
import { Contas } from './pages/contas';
import { Cartoes } from './pages/cartoes';
import { Transacoes } from './pages/transacoes';
import { Faturas } from './pages/faturas';
import { TemaProvider } from './contexts/temaContext';
import { Perfil } from './pages/perfil';

export default function App() {
  return (
    <TemaProvider>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />

          <Route
            element={
              <RotaPrivada>
                <LayoutApp />
              </RotaPrivada>
            }
          >
            <Route
              path="/dashboard"
              element={<Dashboard />}
            />
            <Route
              path="/transacoes"
              element={<Transacoes />}
            />
            <Route
              path="/faturas"
              element={<Faturas />}
            />
            <Route
              path="/contas"
              element={<Contas />}
            />
            <Route
              path="/cartoes"
              element={<Cartoes />}
            />
            <Route
              path="/categorias"
              element={<Categorias />}
            />
            <Route
              path="/instituicoes"
              element={<Instituicoes />}
            />
            <Route path="/perfil" element={<Perfil />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </TemaProvider>
  );
}