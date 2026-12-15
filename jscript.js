// Login e cadastro do Bolso Rico (Supabase Auth).
// E-mail e senha, Google e Apple, recuperação de senha e painel do
// administrador (lista de cadastros). O painel financeiro fica em
// financeiro.js e recebe o usuário logado por window.BolsoPainel.
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  if (!window.supabase || !window.MONEYTRACK_CONFIG) {
    const msg = $("authMsg");
    if (msg) {
      msg.textContent = "Erro na configuração do Supabase. Verifique o config.js.";
      msg.className = "msg show err";
    }
    return;
  }

  const supabase = window.supabase.createClient(
    window.MONEYTRACK_CONFIG.SUPABASE_URL,
    window.MONEYTRACK_CONFIG.SUPABASE_ANON_KEY
  );
  window.bolsoSupabase = supabase;

  const tabEntrar = $("tabEntrar");
  const tabCriar = $("tabCriar");
  const entrarBox = $("entrarBox");
  const criarBox = $("criarBox");
  const submit = $("submit");
  const forgot = $("forgot");
  const views = { auth: $("authView"), forgot: $("forgotView"), reset: $("resetView") };

  function normEmail(v) {
    return (v || "").replace(/[\s\u200B-\u200D\uFEFF]+/g, "").toLowerCase();
  }
  function showMsg(id, text, ok) {
    const m = $(id);
    m.textContent = text;
    m.className = "msg show " + (ok ? "ok" : "err");
  }
  function clearMsg(id) {
    const m = $(id);
    m.textContent = "";
    m.className = "msg";
  }
  let telaAuthAtual = "auth";

  /* "Manter meu e-mail": guarda só o e-mail da aba Entrar neste
     aparelho. A senha nunca é guardada. */
  const CHAVE_EMAIL_LEMBRADO = "bolsoRicoEmailLembrado";
  function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
  function emailLembrado() {
    try {
      const email = normEmail(window.localStorage.getItem(CHAVE_EMAIL_LEMBRADO));
      return emailValido(email) ? email : "";
    } catch (erro) {
      return "";
    }
  }
  function apagarEmailLembrado() {
    try { window.localStorage.removeItem(CHAVE_EMAIL_LEMBRADO); } catch (erro) {}
  }
  function sincronizarEmailLembrado() {
    const caixa = $("manterEmail");
    if (!caixa || !caixa.checked) {
      apagarEmailLembrado();
      return;
    }
    const email = normEmail($("emailEntrar").value);
    if (!emailValido(email)) {
      apagarEmailLembrado();
      return;
    }
    try { window.localStorage.setItem(CHAVE_EMAIL_LEMBRADO, email); } catch (erro) {}
  }
  function restaurarEmailLembrado() {
    const caixa = $("manterEmail");
    const campo = $("emailEntrar");
    if (!caixa || !campo) return;
    const email = emailLembrado();
    caixa.checked = !!email;
    // Só a aba Entrar recebe o e-mail guardado: nada é copiado
    // para Criar conta nem para Recuperar senha.
    if (email && telaAuthAtual === "auth" && !criandoConta()) campo.value = email;
  }
  function showView(name) {
    telaAuthAtual = name;
    Object.entries(views).forEach(([key, el]) =>
      el.classList.toggle("hidden", key !== name)
    );
    aplicarDesabilitados();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  /* Campos de tela escondida ficam desabilitados: assim o
     preenchimento automático do celular não clona nome, e-mail
     nem senha de uma tela para a outra. */
  function aplicarDesabilitados() {
    const criar = criandoConta();
    const mapa = {
      emailEntrar: telaAuthAtual !== "auth" || criar,
      senhaEntrar: telaAuthAtual !== "auth" || criar,
      manterEmail: telaAuthAtual !== "auth" || criar,
      nome: telaAuthAtual !== "auth" || !criar,
      emailCriar: telaAuthAtual !== "auth" || !criar,
      senhaCriar: telaAuthAtual !== "auth" || !criar,
      emailRecuperacao: telaAuthAtual !== "forgot",
      novaSenha: telaAuthAtual !== "reset",
      confirmarSenha: telaAuthAtual !== "reset",
    };
    Object.entries(mapa).forEach(([id, desabilitado]) => {
      const el = $(id);
      if (el) el.disabled = desabilitado;
    });
  }
  /* Ao trocar de tela/aba, todos os campos de acesso são limpos:
     nada digitado numa tela aparece na outra. A única exceção é o
     e-mail guardado pela caixinha "Manter meu e-mail", que volta
     só para a aba Entrar (a senha sempre fica em branco). */
  function limparCamposAcesso(restaurarLembrado) {
    ["nome", "emailEntrar", "senhaEntrar", "emailCriar", "senhaCriar",
     "emailRecuperacao", "novaSenha", "confirmarSenha"].forEach((id) => {
      const el = $(id);
      if (el) el.value = "";
    });
    ["senhaEntrar", "senhaCriar", "novaSenha", "confirmarSenha"].forEach(hidePassword);
    if (restaurarLembrado !== false) restaurarEmailLembrado();
    else {
      const caixa = $("manterEmail");
      if (caixa) caixa.checked = !!emailLembrado();
    }
  }
  function hidePassword(inputId) {
    const input = $(inputId);
    const btn = document.querySelector('[data-eye="' + inputId + '"]');
    if (!input || !btn) return;
    input.type = "password";
    btn.classList.remove("showing");
    btn.setAttribute("aria-pressed", "false");
    const label = "Mostrar " + btn.dataset.label;
    btn.setAttribute("aria-label", label);
    btn.title = label;
  }

  /* Olhinho das senhas: delegação de clique (o preventDefault no toque
     cancelava o clique no iPhone e o botão não respondia) */
  document.addEventListener("click", (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest("[data-eye]") : null;
    if (!btn) return;
    const input = $(btn.dataset.eye);
    if (!input) return;
    const showing = input.type === "password";
    input.type = showing ? "text" : "password";
    btn.classList.toggle("showing", showing);
    btn.setAttribute("aria-pressed", String(showing));
    const label = (showing ? "Esconder " : "Mostrar ") + btn.dataset.label;
    btn.setAttribute("aria-label", label);
    btn.title = label;
  });

  function criandoConta() {
    return tabCriar.classList.contains("active");
  }
  function mode(criar) {
    tabEntrar.classList.toggle("active", !criar);
    tabCriar.classList.toggle("active", criar);
    // Cada aba tem seus próprios campos: o que foi digitado em Entrar
    // não aparece em Criar conta, e vice-versa.
    entrarBox.classList.toggle("hidden", criar);
    criarBox.classList.toggle("hidden", !criar);
    forgot.classList.toggle("hidden", criar);
    submit.textContent = criar ? "Criar conta" : "Entrar";
    // Ao trocar de aba, limpa nome, e-mails e senhas das duas abas
    // (senhas voltam escondidas) para nada ser clonado entre elas.
    limparCamposAcesso();
    aplicarDesabilitados();
    clearMsg("authMsg");
  }
  function limparSenhas() {
    limparCamposAcesso();
  }
  tabEntrar.onclick = () => mode(false);
  tabCriar.onclick = () => mode(true);

  /* Marcar guarda o e-mail digitado; desmarcar apaga o guardado.
     Enquanto marcada, trocar o e-mail atualiza o que fica guardado. */
  $("manterEmail").addEventListener("change", sincronizarEmailLembrado);
  $("emailEntrar").addEventListener("input", () => {
    if ($("manterEmail").checked) sincronizarEmailLembrado();
  });

  function traduzErro(erro) {
    const texto = String((erro && erro.message) || "");
    if (/invalid login credentials/i.test(texto))
      return "E-mail ou senha incorretos. Confira e tente de novo.";
    if (/already registered|already exists/i.test(texto))
      return "Esse e-mail já tem conta. Toque em Entrar para continuar.";
    if (/email not confirmed/i.test(texto))
      return "Confirme seu e-mail para entrar. Veja o link que enviamos para você.";
    if (/password should be|weak password/i.test(texto))
      return "A senha precisa ter pelo menos 8 caracteres.";
    if (/rate limit|too many|for security purposes/i.test(texto))
      return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
    if (/error sending.*email|email address not authorized|smtp/i.test(texto))
      return "O envio de e-mail ainda não está liberado no servidor. Avise o responsável pelo app para liberar o envio de e-mails.";
    if (/provider is not enabled|unsupported provider/i.test(texto))
      return "Esse jeito de entrar ainda não está liberado. Use e-mail e senha ou o Google.";
    return "Não foi possível concluir. Confira os dados e tente de novo.";
  }

  const redirectTo = window.location.origin + window.location.pathname;

  async function handleAuth(ev) {
    if (ev) ev.preventDefault();
    if (submit.disabled) return false;
    const criar = criandoConta();
    const emailInput = $(criar ? "emailCriar" : "emailEntrar");
    const senhaInput = $(criar ? "senhaCriar" : "senhaEntrar");
    const email = normEmail(emailInput.value);
    const senha = (senhaInput.value || "").replace(/[\u200B-\u200D\uFEFF]/g, "");
    emailInput.value = email;
    if (!emailValido(email)) {
      showMsg("authMsg", "Coloque um e-mail válido para continuar.", false);
      emailInput.focus();
      return false;
    }
    if (senha.length < 8) {
      showMsg("authMsg", "A senha precisa ter pelo menos 8 caracteres.", false);
      senhaInput.focus();
      return false;
    }
    const nome = $("nome").value.trim();
    if (criar && !nome) {
      showMsg("authMsg", "Coloque seu nome para criar a conta.", false);
      $("nome").focus();
      return false;
    }
    submit.disabled = true;
    submit.textContent = "Aguarde...";
    clearMsg("authMsg");
    try {
      if (criar) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: redirectTo, data: { full_name: nome } },
        });
        if (error) throw error;
        if (data.session) {
          await verificarSessao(data.session);
        } else {
          limparSenhas();
          mode(false);
          showMsg(
            "authMsg",
            "Conta criada! Verifique seu e-mail e toque no link de confirmação para entrar.",
            true
          );
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password: senha,
        });
        if (error) throw error;
        sincronizarEmailLembrado();
        await verificarSessao(data.session);
      }
    } catch (erro) {
      console.error("Erro de autenticação:", erro);
      showMsg("authMsg", traduzErro(erro), false);
      $("authMsg").scrollIntoView({ block: "center", behavior: "smooth" });
    } finally {
      submit.disabled = false;
      submit.textContent = criandoConta() ? "Criar conta" : "Entrar";
    }
    return false;
  }
  $("form").addEventListener("submit", handleAuth);
  submit.addEventListener("click", handleAuth);

  async function loginSocial(provedor) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: provedor,
      options: { redirectTo },
    });
    if (error) {
      console.error("Erro no login social:", error);
      showMsg("authMsg", traduzErro(error), false);
    }
  }
  $("btnGoogle").addEventListener("click", () => loginSocial("google"));
  $("btnApple").addEventListener("click", () => loginSocial("apple"));

  /* Esqueci minha senha: envia o link de verdade pelo Supabase */
  forgot.onclick = (ev) => {
    ev.preventDefault();
    // Não copia o e-mail da aba Entrar: a recuperação abre em branco.
    limparCamposAcesso(false);
    clearMsg("forgotMsg");
    clearMsg("authMsg");
    showView("forgot");
  };
  $("backForgot").onclick = (ev) => {
    ev.preventDefault();
    limparCamposAcesso(false);
    clearMsg("forgotMsg");
    showView("auth");
    mode(false);
  };
  async function handleForgot(ev) {
    if (ev) ev.preventDefault();
    if ($("btnForgot").disabled) return false;
    const input = $("emailRecuperacao");
    const email = normEmail(input.value);
    input.value = email;
    if (!emailValido(email)) {
      showMsg("forgotMsg", "Coloque um e-mail válido para receber o link de recuperação.", false);
      input.focus();
      return false;
    }
    const btn = $("btnForgot");
    btn.disabled = true;
    btn.textContent = "Enviando...";
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    btn.disabled = false;
    btn.textContent = "Enviar e-mail de recuperação";
    if (error) {
      console.error("Erro ao enviar recuperação:", error);
      showMsg("forgotMsg", traduzErro(error), false);
    } else {
      showMsg(
        "forgotMsg",
        "E-mail de recuperação enviado para " + email + ". Verifique seu e-mail e toque no link para criar a nova senha.",
        true
      );
    }
    $("forgotMsg").scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  }
  $("forgotForm").addEventListener("submit", handleForgot);
  $("btnForgot").addEventListener("click", handleForgot);

  /* Criar nova senha: abre quando a pessoa chega pelo link do e-mail */
  $("backReset").onclick = (ev) => {
    ev.preventDefault();
    limparCamposAcesso(false);
    clearMsg("resetMsg");
    clearMsg("forgotMsg");
    showView("forgot");
  };
  async function handleReset(ev) {
    if (ev) ev.preventDefault();
    const nova = $("novaSenha").value;
    const confirmar = $("confirmarSenha").value;
    const go = $("goLogin");
    if (nova.length < 8) {
      go.classList.add("hidden");
      showMsg("resetMsg", "A nova senha precisa ter pelo menos 8 caracteres.", false);
      return false;
    }
    if (nova !== confirmar) {
      go.classList.add("hidden");
      showMsg("resetMsg", "As senhas não são iguais. Confira e tente de novo.", false);
      return false;
    }
    const btn = $("btnReset");
    btn.disabled = true;
    btn.textContent = "Salvando...";
    const { error } = await supabase.auth.updateUser({ password: nova });
    btn.disabled = false;
    btn.textContent = "Salvar nova senha";
    if (error) {
      console.error("Erro ao trocar a senha:", error);
      go.classList.add("hidden");
      showMsg("resetMsg", traduzErro(error), false);
      return false;
    }
    showMsg("resetMsg", "Senha alterada com sucesso! Agora você já pode entrar com a nova senha.", true);
    go.classList.remove("hidden");
    $("resetMsg").scrollIntoView({ block: "center", behavior: "smooth" });
    $("novaSenha").value = "";
    $("confirmarSenha").value = "";
    hidePassword("novaSenha");
    hidePassword("confirmarSenha");
    return false;
  }
  $("resetForm").addEventListener("submit", handleReset);
  $("btnReset").addEventListener("click", handleReset);
  $("goLogin").onclick = async () => {
    await supabase.auth.signOut();
    showView("auth");
    mode(false);
    limparSenhas();
  };

  /* Telas: login, administração e app */
  function mostrarTela(nomeTela) {
    $("telaLogin").classList.toggle("hide", nomeTela !== "login");
    $("telaAdmin").classList.toggle("hide", nomeTela !== "admin");
    $("telaApp").classList.toggle("hide", nomeTela !== "app");
    window.scrollTo(0, 0);
  }

  let usuarioLogado = null;
  function entrarNoApp(usuario) {
    usuarioLogado = usuario;
    clearMsg("authMsg");
    mostrarTela("app");
    if (window.BolsoPainel) {
      window.BolsoPainel.mostrar("inicio");
      window.BolsoPainel.carregarDados(usuario);
    }
  }

  async function mostrarAdmin(usuario) {
    usuarioLogado = usuario;
    mostrarTela("admin");
    const lista = $("adminLista");
    const { data: usuarios, error } = await supabase.rpc("list_moneytrack_users");
    if (error) {
      console.error("Erro ao listar usuários:", error);
      $("adminTotal").textContent = "0";
      lista.textContent =
        "Acesso administrativo confirmado, mas a lista de cadastros não carregou. Tente recarregar a página.";
      return;
    }
    $("adminTotal").textContent = String(usuarios.length);
    lista.innerHTML = "";
    usuarios.forEach((item) => {
      const linha = document.createElement("div");
      linha.className = "adminLinha";
      const email = document.createElement("b");
      email.textContent = item.email || item.id;
      const data = document.createElement("span");
      data.textContent = item.created_at
        ? new Date(item.created_at).toLocaleDateString("pt-BR")
        : "";
      linha.append(email, data);
      lista.appendChild(linha);
    });
    if (!usuarios.length) lista.textContent = "Nenhum usuário cadastrado.";
  }

  let verificacaoAtual = 0;
  async function verificarSessao(session) {
    const verificacao = ++verificacaoAtual;
    if (!session || !session.user) {
      usuarioLogado = null;
      if (window.BolsoPainel) window.BolsoPainel.limparDados();
      mostrarTela("login");
      return;
    }
    const usuario = session.user;
    // Renovação de token da mesma sessão não recarrega o app nem perde o que está na tela
    if (usuarioLogado && usuarioLogado.id === usuario.id && !$("telaApp").classList.contains("hide")) return;
    let administrador = false;
    try {
      const { data, error } = await supabase.rpc("is_moneytrack_admin");
      if (error) console.error("Erro ao verificar administrador:", error);
      administrador = !error && data === true;
    } catch (erro) {
      console.error("Erro ao verificar administrador:", erro);
    }
    if (verificacao !== verificacaoAtual) return;
    if (administrador) await mostrarAdmin(usuario);
    else entrarNoApp(usuario);
  }

  async function sair() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      alert("Não foi possível sair da conta.");
      return;
    }
    usuarioLogado = null;
    if (window.BolsoPainel) window.BolsoPainel.limparDados();
    limparSenhas();
    showView("auth");
    mode(false);
    mostrarTela("login");
  }
  $("btnSair").addEventListener("click", sair);
  $("adminSair").addEventListener("click", sair);
  $("adminAbrirPainel").addEventListener("click", () => {
    if (usuarioLogado) entrarNoApp(usuarioLogado);
  });

  supabase.auth.onAuthStateChange((evento, session) => {
    setTimeout(() => {
      if (evento === "PASSWORD_RECOVERY") {
        limparCamposAcesso(false);
        mostrarTela("login");
        showView("reset");
        return;
      }
      verificarSessao(session);
    }, 0);
  });

  (async function iniciar() {
    mode(false);
    // Chegou pelo link de recuperação: fica na tela de criar nova senha
    if (/type=recovery/.test(window.location.hash)) {
      limparCamposAcesso(false);
      mostrarTela("login");
      showView("reset");
      return;
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      mostrarTela("login");
      showMsg("authMsg", "Erro ao verificar sua sessão. Recarregue a página.", false);
      return;
    }
    await verificarSessao(data.session);
  })();
})();
