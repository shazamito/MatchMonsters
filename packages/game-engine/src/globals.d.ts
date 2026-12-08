/**
 * structuredClone existe em todos os runtimes-alvo (Cloudflare Workers, Node >= 17, navegadores),
 * mas não pertence à lib ES2022. Declaração mínima para manter o motor sem tipos de DOM/Node.
 */
declare function structuredClone<T>(value: T): T;
