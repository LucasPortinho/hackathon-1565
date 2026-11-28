"use client";
import { useEffect, useRef, useState } from "react";
import { getMe, signup } from "./api";
import { AuthShell, ErrorLine, GoogleButton, OrDivider, PasswordField, SubmitButton } from "./AuthShell";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Criar conta: nome, e-mail e senha. Depois segue para as boas-vindas (CNPJ). */
export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState({ field: "", text: "" });
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null) };

  useEffect(() => {
    let alive = true;
    getMe().then(() => { if (alive) window.location.assign("/app"); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const fail = (field, text) => { setError({ field, text }); refs[field]?.current?.focus(); };

  async function onSubmit(e) {
    e.preventDefault();
    if (loading) return;
    if (name.trim().length < 2) return fail("name", "Diga como podemos te chamar.");
    if (!EMAIL.test(email.trim())) return fail("email", "Confira o e-mail.");
    if (password.length < 8) return fail("password", "A senha precisa de pelo menos 8 caracteres.");
    setError({ field: "", text: "" });
    setLoading(true);
    try {
      await signup(name.trim(), email.trim(), password);
      const plano = new URLSearchParams(window.location.search).get("plano");
      window.location.assign(`/boas-vindas${plano ? `?plano=${encodeURIComponent(plano)}` : ""}`);
    } catch (err) {
      setLoading(false);
      if (err.code === "EMAIL_TAKEN") return fail("email", "Já existe uma conta com esse e-mail. Entre ou recupere a senha.");
      fail(err.code === "BAD_REQUEST" ? "password" : "", err.message || "Não foi possível criar a conta. Tente de novo.");
    }
  }
  const inv = (f) => (error.field === f ? true : undefined);
  const clear = () => { if (error.text) setError({ field: "", text: "" }); };

  return (
    <AuthShell>
      <h1 className="lg-title">Criar sua conta</h1>
      <p className="lg-sub">Grátis para começar. Leva menos de um minuto.</p>

      <div className="lg-alt"><GoogleButton label="Criar conta com Google" /></div>
      <OrDivider />

      <form className="lg-form" onSubmit={onSubmit} noValidate aria-busy={loading}>
        <div className="lg-field">
          <label htmlFor="sg-name">Seu nome</label>
          <input ref={refs.name} id="sg-name" type="text" autoComplete="name" autoFocus placeholder="Como quer ser chamado"
            value={name} onChange={(e) => { setName(e.target.value); clear(); }} aria-invalid={inv("name")} aria-describedby={inv("name") ? "lg-error" : undefined} disabled={loading} />
        </div>
        <div className="lg-field">
          <label htmlFor="sg-email">E-mail</label>
          <input ref={refs.email} id="sg-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="voce@email.com"
            value={email} onChange={(e) => { setEmail(e.target.value); clear(); }} aria-invalid={inv("email")} aria-describedby={inv("email") ? "lg-error" : undefined} disabled={loading} />
        </div>
        <PasswordField id="sg-password" label="Senha" value={password} inputRef={refs.password} autoComplete="new-password" placeholder="Pelo menos 8 caracteres"
          onChange={(e) => { setPassword(e.target.value); clear(); }} invalid={error.field === "password"} describedBy={error.field === "password" ? "lg-error" : undefined} disabled={loading} />

        <ErrorLine>{error.text}</ErrorLine>
        <SubmitButton loading={loading} busyText="Criando a conta…">Criar conta</SubmitButton>
      </form>

      <p className="lg-switch">Já tem conta? <a href="/entrar">Entrar</a></p>
      <p className="lg-foot">Ao criar a conta, você concorda em usar o Emprio como apoio: ele prepara, você confere e decide.</p>
    </AuthShell>
  );
}
