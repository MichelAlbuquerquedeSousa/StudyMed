/** Rotas abertas sem login. Todo o resto (Estudos e Vida) exige login no proxy. */
export const PUBLIC_PATHS = ["/login", "/redefinir-senha", "/privacidade"];

export const isPublicPath = (pathname: string) => PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
