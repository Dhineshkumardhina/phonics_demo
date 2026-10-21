declare module 'cloudflare:node' {
  export function httpServerHandler(port: number): any;
  export function httpServerHandler(options: { port: number } | any): any;
  export function httpServerHandler(server: any): any;
  export function handleAsNodeRequest(
    port: number | { port: number },
    request: Request,
    env?: unknown,
    ctx?: unknown,
  ): Promise<Response>;
}
