const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:3333').replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'wallet_plus_token';

export class ErroAPI extends Error {
    status: number;
    detalhes?: unknown;

    constructor(mensagem: string, status: number, detalhes?: unknown) {
        super(mensagem);
        this.name = 'ErroAPI';
        this.status = status;
        this.detalhes = detalhes;
    }
}

interface RespostaErroAPI {
    erro?: string;
    detalhes?: Array<{ message ?: string}>;
}

export async function requisicaoAPI<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
    const headers = new Headers(opcoes.headers);

    if (opcoes.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const resposta = await fetch(`${API_URL}${caminho}`, {
        ...opcoes,
        headers,
    });

    if (resposta.status === 204) {
        return undefined as T;
    }

    const dados = await resposta.json().catch(() => null);

    if (!resposta.ok) {
        const corpoErro = dados as RespostaErroAPI | null;
        
        const mensagem = corpoErro?.detalhes?.[0]?.message || corpoErro?.erro || 'Erro ao comunicar com o servidor';
        
        throw new ErroAPI(mensagem, resposta.status, corpoErro?.detalhes);
    }
    
    return dados as T;
}