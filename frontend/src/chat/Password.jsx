"use client";
import { useEffect, useRef, useState } from "react";
import { forgotPassword, resetPassword } from "./api";
import { AuthShell, ErrorLine, PasswordField, SubmitButton } from "./AuthShell";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Esqueci a senha: pede o e-mail e sempre confirma, sem revelar se a conta existe. */
export function Forgot() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;
    if (!EMAIL.test(email.trim())) { setError("Confira o e-mail."); ref.current?.focus(); return; }
    setError(""); setLoading(true);
    try { await forgotPassword(email.trim()); setSent(true); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <AuthShell>
      {sent ? (
        <div className="lg-done" role="status">
          <h1 className="lg-title">Confira seu e-mail</h1>
          <p className="lg-sub">Se existir uma conta com <b>{email.trim()}</b>, mandamos um link para criar uma senha nova. Ele vale por 30 minutos.</p>
          <a href="/entrar" className="e-button e-button--lg e-button--block lg-submit">Voltar para entrar</a>
          <button type="button" className="lg-inline-link lg-center" onClick={() => setSent(false)}>Usar outro e-mail</button>
        </div>
      ) : (
        <>
          <h1 className="lg-title">Esqueceu a senha?</h1>
          <p className="lg-sub">Diga o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
          <form className="lg-form" onSubmit={onSubmit} noValidate aria-busy={loading}>
            <div className="lg-field">
              <label htmlFor="fg-email">E-mail</label>
              <input ref={ref} id="fg-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus placeholder="voce@email.com"
                value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} aria-invalid={error ? true : undefined} aria-describedby={error ? "lg-error" : undefined} disabled={loading} />
            </div>
            <ErrorLine>{error}</ErrorLine>
            <SubmitButton loading={loading} busyText="Enviando…">Mandar o link</SubmitButton>
          </form>
          <p className="lg-switch">Lembrou? <a href="/entrar">Entrar</a></p>
        </>
      )}
    </AuthShell>
  );
}

/** Redefinir a senha com o token do link. */
export function Reset() {
  const [token, setToken] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);

  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") || ""); }, []);

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;
    if (password.length < 8) { setError("A senha precisa de pelo menos 8 caracteres."); ref.current?.focus(); return; }
    if (password !== confirm) { setError("As duas senhas não são iguais."); return; }
    setError(""); setLoading(true);
    try { await resetPassword(token, password); setDone(true); }
    catch (err) { setError(err.code === "INVALID_TOKEN" ? "Esse link venceu ou já foi usado. Peça um novo." : err.message); }
    finally { setLoading(false); }
  }

  if (token === null) return <AuthShell><p className="lg-sub">Carregando…</p></AuthShell>;
  return (
    <AuthShell>
      {done ? (
        <div className="lg-done" role="status">
          <h1 className="lg-title">Senha nova salva</h1>
          <p className="lg-sub">Por segurança, saímos da sua conta em todos os aparelhos. Entre de novo com a senha nova.</p>
          <a href="/entrar" className="e-button e-button--lg e-button--block lg-submit">Entrar</a>
        </div>
      ) : !token ? (
        <div className="lg-done">
          <h1 className="lg-title">Link incompleto</h1>
          <p className="lg-sub">Abra o link do e-mail de novo, ou peça um novo.</p>
          <a href="/esqueci-senha" className="e-button e-button--lg e-button--block lg-submit">Pedir um link novo</a>
        </div>
      ) : (
        <>
          <h1 className="lg-title">Criar uma senha nova</h1>
          <p className="lg-sub">Use pelo menos 8 caracteres. Depois, entre com ela.</p>
          <form className="lg-form" onSubmit={onSubmit} noValidate aria-busy={loading}>
            <PasswordField id="rs-password" label="Senha nova" value={password} inputRef={ref} autoComplete="new-password" placeholder="Pelo menos 8 caracteres"
              onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }} invalid={!!error} disabled={loading} />
            <PasswordField id="rs-confirm" label="Repita a senha" value={confirm} autoComplete="new-password" placeholder="A mesma senha"
              onChange={(e) => { setConfirm(e.target.value); if (error) setError(""); }} invalid={!!error} describedBy={error ? "lg-error" : undefined} disabled={loading} />
            <ErrorLine>{error}</ErrorLine>
            <SubmitButton loading={loading} busyText="Salvando…">Salvar a senha nova</SubmitButton>
          </form>
          {error.includes("venceu") ? <p className="lg-switch"><a href="/esqueci-senha">Pedir um link novo</a></p> : null}
        </>
      )}
    </AuthShell>
  );
}
