import { NextResponse } from "next/server";

// Só confere se o cookie existe; quem valida a sessão de verdade é a API.
export function middleware(request) {
  if (request.cookies.has("emprio_session")) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/app/:path*", "/app"] };
