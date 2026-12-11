import {  type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/authContext";

export function RotaPrivada({ children} : {children: ReactNode}) {
    const { estaAutenticado, carregando} = useAuth();

    if (carregando) {
        return (
            <main className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
                <p className="text-sm animate-pulse">Verificando sessão...</p>
            </main>
        );
    }

    if (!estaAutenticado) {
        return <Navigate to ="/login" replace />;
    }

    return <>{children}</>;
}