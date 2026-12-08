import type { FastifyReply, FastifyRequest } from 'fastify';

declare module '@fastify/jwt' {
    interface FastifyJWT {
        payload: { nome: string; email: string};
        user: {
            sub: string;
            nome: string;
            email: string;
        };
    }
}

export async function autenticar(request: FastifyRequest, reply: FastifyReply) {
    try {
        await request.jwtVerify();
    } catch {
        return reply.status(401).send({
            erro: 'Token ausente ou inválido',
        });
    }
}