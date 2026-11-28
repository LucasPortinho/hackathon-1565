"use client";
import { useEffect, useRef, useState } from "react";
import { getMe, login } from "./api";
import { AuthShell, ErrorLine, GoogleButton, OrDivider, PasswordField, SubmitButton, safeNext } from "./AuthShell";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  // Já tem sessão válida: não precisa entrar de novo.
  useEffect(() => {
    let alive = true;
    getMe().then(() => { if (alive) window.location.assign("/app"); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;
    if (!email.trim() || !password) {
      setError("Informe seu e-mail e sua senha.");
      (!email.trim() ? emailRef : passwordRef).current?.focus();
      return;
    }
    setError("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      window.location.assign(safeNext());
    } catch (err) {
      setError(err?.message || "Não foi possível entrar. Tente de novo.");
      setLoading(false);
      passwordRef.current?.select();
    }
  }
  const clear = () => { if (error) setError(""); };

  return (
    <AuthShell>
      <h1 className="lg-title">Entrar na sua conta</h1>
      <p className="lg-sub">Que bom te ver de novo. Continue de onde parou.</p>

      <div className="lg-alt"><GoogleButton label="Entrar com Google" /></div>
      <OrDivider />

      <form className="lg-form" onSubmit={onSubmit} noValidate aria-busy={loading}>
        <div className="lg-field">
          <label htmlFor="lg-email">E-mail</label>
          <input ref={emailRef} id="lg-email" type="email" name="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus
            placeholder="voce@email.com" value={email} onChange={(e) => { setEmail(e.target.value); clear(); }}
            aria-invalid={error ? true : undefined} aria-describedby={error ? "lg-error" : undefined} disabled={loading} />
        </div>
        <PasswordField id="lg-password" label="Senha" value={password} inputRef={passwordRef} onChange={(e) => { setPassword(e.target.value); clear(); }}
          invalid={!!error} describedBy={error ? "lg-error" : undefined} disabled={loading} />
        <a href="/esqueci-senha" className="lg-inline-link">Esqueci minha senha</a>

        <ErrorLine>{error}</ErrorLine>
        <SubmitButton loading={loading} busyText="Entrando…">Entrar</SubmitButton>
      </form>

      <p className="lg-switch">Ainda não tem conta? <a href="/criar-conta">Criar conta grátis</a></p>
      <p className="lg-foot">Seus dados ficam protegidos e nada é pago ou enviado sem a sua confirmação.</p>
    </AuthShell>
  );
}
