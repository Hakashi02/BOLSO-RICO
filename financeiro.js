// Painel financeiro do Bolso Rico.
// Salva os dados do usuário logado em public.moneytrack_dados (Supabase).
document.addEventListener("DOMContentLoaded", () => {
  if (!window.supabase || !window.MONEYTRACK_CONFIG) return;

  const supabase = window.supabase.createClient(
    window.MONEYTRACK_CONFIG.SUPABASE_URL,
    window.MONEYTRACK_CONFIG.SUPABASE_ANON_KEY
  );

  const $ = (id) => document.getElementById(id);
  const dinheiro = (valor) =>
    Number(valor || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  const hojeISO = () => {
    const agora = new Date();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    return `${agora.getFullYear()}-${mes}-${dia}`;
  };
  const novoId = () =>
    window.crypto?.randomUUID?.() || String(Date.now() + Math.random());
  // Data da parcela i (0 = primeira) a partir do primeiro vencimento,
  // respeitando o último dia de meses mais curtos.
  const dataDaParcela = (primeiroVencimento, i) => {
    const base = new Date(`${primeiroVencimento}T12:00:00`);
    if (Number.isNaN(base.getTime())) return null;
    const ultimoDia = new Date(base.getFullYear(), base.getMonth() + i + 1, 0).getDate();
    return new Date(base.getFullYear(), base.getMonth() + i, Math.min(base.getDate(), ultimoDia), 12);
  };
  const mesAno = (data) => {
    const texto = data.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  };

  let usuario = null;
  let dados = dadosVazios();
  let carregado = false;

  function dadosVazios() {
    return {
      salario: null,
      entradas: [],
      saidas: [],
      despesas: [],
      parcelas: [],
      limiteCredito: 0,
      perfil: { nome: "", foto: "" },
    };
  }

  function normalizar(bruto) {
    const base = dadosVazios();
    if (!bruto || typeof bruto !== "object") return base;
    return {
      salario: bruto.salario || null,
      entradas: Array.isArray(bruto.entradas) ? bruto.entradas : [],
      saidas: Array.isArray(bruto.saidas) ? bruto.saidas : [],
      despesas: Array.isArray(bruto.despesas) ? bruto.despesas : [],
      parcelas: Array.isArray(bruto.parcelas) ? bruto.parcelas : [],
      limiteCredito: Number(bruto.limiteCredito || 0),
      perfil: { nome: bruto.perfil?.nome || "", foto: bruto.perfil?.foto || "" },
    };
  }

  async function carregar() {
    if (!usuario) return;
    const { data, error } = await supabase
      .from("moneytrack_dados")
      .select("dados")
      .eq("user_id", usuario.id)
      .maybeSingle();
    if (error) {
      console.error("Erro ao carregar dados financeiros:", error);
      carregado = false;
      alert("Não foi possível carregar seus dados. Recarregue a página antes de cadastrar algo, para não perder informações.");
      return;
    }
    dados = normalizar(data?.dados);
    carregado = true;
    preencherSalario();
    renderizar();
  }

  async function salvar(mensagemId, anterior) {
    if (!usuario || !carregado) {
      if (mensagemId) $(mensagemId).textContent = "Aguarde o carregamento dos seus dados.";
      return false;
    }
    const { error } = await supabase.from("moneytrack_dados").upsert({
      user_id: usuario.id,
      dados,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error("Erro ao salvar dados financeiros:", error);
      if (anterior) dados = anterior;
      renderizar();
      if (mensagemId) $(mensagemId).textContent = "Não foi possível salvar. Tente de novo.";
      return false;
    }
    if (mensagemId) $(mensagemId).textContent = "Salvo com sucesso.";
    renderizar();
    return true;
  }

  function noPeriodo(dataISO) {
    if (!dataISO) return false;
    const periodo = $("periodo")?.value || "mes";
    const hoje = hojeISO();
    if (periodo === "dia") return dataISO === hoje;
    if (periodo === "ano") return dataISO.slice(0, 4) === hoje.slice(0, 4);
    return dataISO.slice(0, 7) === hoje.slice(0, 7);
  }

  function soma(itens) {
    return itens.reduce((total, item) => total + Number(item.valor || 0), 0);
  }

  function itemHTML(titulo, detalhe, valor, tipo, id) {
    const sinal = tipo === "entrada" ? "+" : tipo === "saida" ? "-" : "";
    const classeValor = tipo === "entrada" ? "value-positive" : tipo === "saida" ? "value-negative" : "";
    return `<div class="finance-item">
      <div class="item-main"><strong></strong><small></small></div>
      <div class="item-side"><span class="item-value ${classeValor}">${sinal} ${dinheiro(valor)}</span>
      ${id ? `<span class="item-actions"><button type="button" class="finance-button danger" data-excluir="${tipo}:${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}">Excluir</button></span>` : ""}
      </div></div>`;
  }

  function preencherLista(id, itens, vazio) {
    const lista = $(id);
    if (!lista) return;
    if (!itens.length) {
      lista.innerHTML = `<div class="empty-state">${vazio}</div>`;
      return;
    }
    lista.innerHTML = itens.map((item) => item.html).join("");
    // Texto do usuário entra via textContent, nunca como HTML.
    lista.querySelectorAll(".finance-item").forEach((elemento, indice) => {
      elemento.querySelector("strong").textContent = itens[indice].titulo;
      elemento.querySelector("small").textContent = itens[indice].detalhe || "";
    });
  }

  function movimentacoes() {
    const entradas = dados.entradas.map((item) => ({ ...item, tipo: "entrada" }));
    const saidas = dados.saidas.map((item) => ({ ...item, tipo: "saida" }));
    const despesas = dados.despesas
      .filter((item) => item.status === "pago")
      .map((item) => ({
        id: item.id,
        descricao: item.descricao,
        valor: item.valor,
        data: item.vencimento,
        categoria: item.categoria,
        tipo: "despesa",
      }));
    return [...entradas, ...saidas, ...despesas].sort((a, b) =>
      String(b.data).localeCompare(String(a.data))
    );
  }

  function parcelasDoMes(mes) {
    const resultado = [];
    dados.parcelas.forEach((compra) => {
      const valorParcela = Number(compra.valorTotal || 0) / Number(compra.quantidade || 1);
      for (let i = 0; i < Number(compra.quantidade || 0); i++) {
        const data = dataDaParcela(compra.primeiroVencimento, i);
        if (!data) continue;
        const iso = `${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,"0")}-${String(data.getDate()).padStart(2,"0")}`;
        if (iso.slice(0, 7) === mes) {
          resultado.push({
            titulo: compra.produto,
            detalhe: `Parcela ${i + 1}/${compra.quantidade} • ${iso.split("-").reverse().join("/")}`,
            valor: valorParcela,
            data: iso,
          });
        }
      }
    });
    return resultado;
  }

  function preencherSalario() {
    if (!dados.salario) return;
    $("salario").value = dados.salario.valor || "";
    $("dataPagamentoSalario").value = dados.salario.diaPagamento || "";
    $("primeiroPagamento").value = dados.salario.primeiroPagamento || "";
    $("descricaoSalario").value = dados.salario.descricao || "";
  }

  // Lista de compras em acordeão: toca no produto, abre as parcelas; toca de novo, fecha.
  function renderizarComprasParceladas() {
    const lista = $("listaParcelas");
    if (!lista) return;
    lista.innerHTML = "";
    if (!dados.parcelas.length) {
      lista.innerHTML = `<div class="empty-state">Nenhuma compra parcelada cadastrada.</div>`;
      return;
    }
    dados.parcelas.forEach((compra) => {
      const quantidade = Number(compra.quantidade || 1);
      const pagas = Math.min(Number(compra.parcelasPagas || 0), quantidade);
      const valorParcela = Number(compra.valorTotal || 0) / quantidade;
      const card = document.createElement("div");
      card.className = "compra-card";
      const topo = document.createElement("button");
      topo.type = "button";
      topo.className = "compra-topo";
      topo.setAttribute("aria-expanded", "false");
      const info = document.createElement("span");
      info.className = "compra-info";
      const nome = document.createElement("strong");
      nome.textContent = compra.produto;
      const detalhe = document.createElement("small");
      detalhe.textContent = `${quantidade}x de ${dinheiro(valorParcela)} por mês • ${pagas}/${quantidade} pagas`;
      info.append(nome, detalhe);
      const lado = document.createElement("span");
      lado.className = "compra-lado";
      const total = document.createElement("strong");
      total.textContent = dinheiro(compra.valorTotal);
      const seta = document.createElement("span");
      seta.className = "compra-seta";
      seta.textContent = "›";
      lado.append(total, seta);
      topo.append(info, lado);
      const corpo = document.createElement("div");
      corpo.className = "compra-parcelas hidden";
      for (let i = 0; i < quantidade; i++) {
        const vencimento = dataDaParcela(compra.primeiroVencimento, i);
        const linha = document.createElement("div");
        linha.className = "parcela-linha" + (i < pagas ? " paga" : "");
        const texto = document.createElement("span");
        texto.textContent = vencimento
          ? `Parcela ${i + 1}/${quantidade} • ${mesAno(vencimento)}`
          : `Parcela ${i + 1}/${quantidade}`;
        const valor = document.createElement("strong");
        valor.textContent = dinheiro(valorParcela);
        linha.append(texto, valor);
        if (i < pagas) {
          const status = document.createElement("span");
          status.className = "parcela-status paga";
          status.textContent = "Paga";
          linha.append(status);
        } else if (i === pagas) {
          const botao = document.createElement("button");
          botao.type = "button";
          botao.className = "finance-button secondary";
          botao.dataset.pagarParcela = String(compra.id).replace(/[^a-zA-Z0-9_-]/g, "");
          botao.textContent = "Pagar esta parcela";
          linha.append(botao);
        } else {
          const status = document.createElement("span");
          status.className = "parcela-status";
          status.textContent = "Pendente";
          linha.append(status);
        }
        corpo.append(linha);
      }
      const excluir = document.createElement("button");
      excluir.type = "button";
      excluir.className = "finance-button danger compra-excluir";
      excluir.dataset.excluir = `parcela:${String(compra.id).replace(/[^a-zA-Z0-9_-]/g, "")}`;
      excluir.textContent = "Excluir compra";
      corpo.append(excluir);
      card.append(topo, corpo);
      lista.append(card);
    });
  }

  function aplicarPerfil() {
    const nome = dados.perfil?.nome?.trim();
    const foto = dados.perfil?.foto || "";
    if (nome) {
      if ($("perfilNome")) $("perfilNome").textContent = nome;
      if ($("userLabel")) $("userLabel").textContent = nome;
      if ($("perfilNomeInput") && document.activeElement !== $("perfilNomeInput")) $("perfilNomeInput").value = nome;
    }
    ["perfilAvatar", "userAvatar", "perfilNavFoto"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (foto) {
        el.innerHTML = "";
        const img = document.createElement("img");
        img.src = foto;
        img.alt = "Foto do perfil";
        el.append(img);
      } else if (nome) {
        el.textContent = nome.charAt(0).toUpperCase();
      }
    });
  }

  // Mês selecionado no início (anteriores e próximos), cada item com sua cor
  let mesSelecionado = hojeISO().slice(0, 7);
  const coresItens = ["#14919b", "#e76f51", "#2a9d8f", "#e9c46a", "#7b5ea7", "#ef476f", "#118ab2", "#06d6a0", "#f4845f", "#5e60ce", "#bc4749", "#386641"];
  function renderizarMesSelecionado() {
    const lista = $("listaCoresMes");
    if (!lista) return;
    const [ano, mes] = mesSelecionado.split("-").map(Number);
    const nomeMes = new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    if ($("mesSelecionadoLabel")) $("mesSelecionadoLabel").textContent = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
    const itens = [];
    dados.despesas
      .filter((d) => String(d.vencimento || "").slice(0, 7) === mesSelecionado)
      .forEach((d) => itens.push({ nome: d.descricao, valor: Number(d.valor || 0), tipo: "Despesa" }));
    parcelasDoMes(mesSelecionado).forEach((p) => itens.push({ nome: p.titulo, valor: Number(p.valor || 0), tipo: "Parcela" }));
    lista.innerHTML = "";
    if (!itens.length) {
      lista.innerHTML = `<div class="empty-state">Nada neste mês.</div>`;
    }
    itens.forEach((item, i) => {
      const linha = document.createElement("div");
      linha.className = "finance-item";
      const nome = document.createElement("span");
      nome.className = "legend-label";
      const bolinha = document.createElement("span");
      bolinha.className = "legend-dot";
      bolinha.style.background = coresItens[i % coresItens.length];
      nome.append(bolinha, document.createTextNode(`${item.nome} (${item.tipo.toLowerCase()})`));
      const valor = document.createElement("strong");
      valor.textContent = dinheiro(item.valor);
      linha.append(nome, valor);
      lista.append(linha);
    });
    if ($("totalMesSelecionado")) {
      $("totalMesSelecionado").textContent = dinheiro(itens.reduce((t, i) => t + i.valor, 0));
    }
    if ($("inicioSalario") && document.activeElement !== $("inicioSalario")) {
      $("inicioSalario").value = dados.salario?.valor || "";
    }
    if ($("inicioLimite") && document.activeElement !== $("inicioLimite")) {
      $("inicioLimite").value = dados.limiteCredito || "";
    }
  }
  function mudarMesSelecionado(delta) {
    const [ano, mes] = mesSelecionado.split("-").map(Number);
    const d = new Date(ano, mes - 1 + delta, 1);
    mesSelecionado = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    renderizarMesSelecionado();
  }

  function renderizar() {
    aplicarPerfil();
    renderizarMesSelecionado();
    const entradasPeriodo = dados.entradas.filter((item) => noPeriodo(item.data));
    const saidasPeriodo = dados.saidas.filter((item) => noPeriodo(item.data));
    const despesasPagasPeriodo = dados.despesas.filter(
      (item) => item.status === "pago" && noPeriodo(item.vencimento)
    );
    const totalEntradas = soma(entradasPeriodo);
    const totalSaidas = soma(saidasPeriodo) + soma(despesasPagasPeriodo);

    $("saldoRestante").textContent = dinheiro(totalEntradas - totalSaidas);
    $("totalEntradas").textContent = dinheiro(totalEntradas);
    $("totalSaidas").textContent = dinheiro(totalSaidas);
    $("valorSalario").textContent = dinheiro(dados.salario?.valor);
    $("resumoSalario").textContent = dinheiro(dados.salario?.valor);
    $("resumoDataPagamento").textContent = dados.salario?.primeiroPagamento
      ? dados.salario.primeiroPagamento.split("-").reverse().join("/")
      : "Não informado";
    $("totalPago").textContent = dinheiro(
      soma(dados.entradas.filter((item) => item.categoria === "Salário"))
    );
    $("totalPendente").textContent = dinheiro(
      soma(dados.despesas.filter((item) => item.status !== "pago"))
    );

    const ultimas = movimentacoes().slice(0, 5).map((item) => ({
      titulo: item.descricao,
      detalhe: `${item.categoria || item.tipo} • ${String(item.data).split("-").reverse().join("/")}`,
      html: itemHTML(item.descricao, "", item.valor, item.tipo),
    }));
    preencherLista("listaUltimasMovimentacoes", ultimas, "Suas movimentações aparecerão aqui.");

    const vencimentos = dados.despesas
      .filter((item) => item.status !== "pago")
      .sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)))
      .slice(0, 5)
      .map((item) => ({
        titulo: item.descricao,
        detalhe: `Vence em ${String(item.vencimento).split("-").reverse().join("/")}`,
        html: itemHTML(item.descricao, "", item.valor, "despesa"),
      }));
    preencherLista("listaProximosVencimentos", vencimentos, "Nenhuma conta cadastrada.");

    preencherLista(
      "historicoSalario",
      dados.entradas.filter((item) => item.categoria === "Salário").map((item) => ({
        titulo: item.descricao,
        detalhe: String(item.data).split("-").reverse().join("/"),
        html: itemHTML(item.descricao, "", item.valor, "entrada"),
      })),
      "Nenhum pagamento registrado."
    );

    const listaSimples = (itens, tipo) =>
      [...itens]
        .sort((a, b) => String(b.data || b.vencimento).localeCompare(String(a.data || a.vencimento)))
        .map((item) => ({
          titulo: item.descricao,
          detalhe: `${item.categoria || ""} • ${String(item.data || item.vencimento).split("-").reverse().join("/")}`,
          html: itemHTML(item.descricao, "", item.valor, tipo, item.id),
        }));

    preencherLista("listaEntradas", listaSimples(dados.entradas, "entrada"), "Nenhuma entrada registrada.");
    preencherLista("listaSaidas", listaSimples(dados.saidas, "saida"), "Nenhuma saída registrada.");
    preencherLista("listaDespesas", listaSimples(dados.despesas, "despesa"), "Nenhuma despesa cadastrada.");

    const totalParcelas = dados.parcelas.reduce(
      (total, compra) => total + Number(compra.valorTotal || 0), 0
    );
    const compromissoMensal = dados.parcelas.reduce(
      (total, compra) => total + Number(compra.valorTotal || 0) / Number(compra.quantidade || 1), 0
    );
    $("totalComprasParceladas").textContent = dinheiro(totalParcelas);
    const mesAtual = hojeISO().slice(0, 7);
    let restantes = 0;
    dados.parcelas.forEach((compra) => {
      for (let i = 0; i < Number(compra.quantidade || 0); i++) {
        const base = new Date(`${compra.primeiroVencimento}T12:00:00`);
        const ultimoDia = new Date(base.getFullYear(), base.getMonth() + i + 1, 0).getDate();
        const vencimento = new Date(base.getFullYear(), base.getMonth() + i, Math.min(base.getDate(), ultimoDia), 12);
        const iso = `${vencimento.getFullYear()}-${String(vencimento.getMonth()+1).padStart(2,"0")}-${String(vencimento.getDate()).padStart(2,"0")}`;
        if (iso >= hojeISO()) restantes++;
      }
    });
    $("quantidadeParcelasRestantes").textContent = String(restantes);
    $("totalParcelasMensais").textContent = dinheiro(
      soma(parcelasDoMes(mesAtual))
    );

    renderizarComprasParceladas();

    const mesFatura = $("mesFatura")?.value || hojeISO().slice(0, 7);
    preencherLista(
      "listaFaturaMensal",
      parcelasDoMes(mesFatura).map((item) => ({
        ...item,
        html: itemHTML(item.titulo, "", item.valor, "parcela"),
      })),
      "Suas parcelas futuras aparecerão aqui."
    );

    // Rodinhas igual ao vídeo: cada produto/despesa com sua cor na rodinha.
    const mesCredito = hojeISO().slice(0, 7);
    function linhaLegenda(cor, nome, valor) {
      const linha = document.createElement("div");
      linha.className = "finance-item";
      const rotulo = document.createElement("span");
      rotulo.className = "legend-label";
      const bolinha = document.createElement("span");
      bolinha.className = "legend-dot";
      bolinha.style.background = cor;
      rotulo.append(bolinha, document.createTextNode(nome));
      const forte = document.createElement("strong");
      forte.textContent = dinheiro(valor);
      linha.append(rotulo, forte);
      return linha;
    }
    function pintarRodinha(el, segmentos, restoCor) {
      if (!el) return;
      const total = segmentos.reduce((t, seg) => t + seg.valor, 0);
      if (total <= 0) { el.style.background = "#d3e5e8"; return; }
      let acumulado = 0;
      const partes = segmentos.filter((seg) => seg.valor > 0).map((seg) => {
        const de = acumulado / total * 100;
        acumulado += seg.valor;
        return `${seg.cor} ${de}% ${acumulado / total * 100}%`;
      });
      el.style.background = `conic-gradient(${partes.join(", ")})`;
    }

    // Crédito: cada compra parcelada ocupa sua cor; o resto é o disponível.
    const comprasCredito = dados.parcelas.map((compra, i) => ({
      nome: compra.produto,
      cor: coresItens[i % coresItens.length],
      valor: Math.max(0, Number(compra.quantidade || 0) - Number(compra.parcelasPagas || 0))
        * Number(compra.valorTotal || 0) / Number(compra.quantidade || 1),
    })).filter((c) => c.valor > 0);
    const creditoUtilizado = comprasCredito.reduce((t, c) => t + c.valor, 0);
    const limite = Number(dados.limiteCredito || 0);
    const creditoDisponivel = Math.max(0, limite - creditoUtilizado);
    $("creditoDisponivelNovo").textContent = dinheiro(limite);
    pintarRodinha($("graficoCreditoNovo"),
      [...comprasCredito, { cor: "#22c55e", valor: creditoDisponivel }]);
    const legendaCredito = $("listaLegendaCredito");
    if (legendaCredito) {
      legendaCredito.innerHTML = "";
      legendaCredito.append(linhaLegenda("#f59e0b", "Crédito utilizado", creditoUtilizado));
      comprasCredito.forEach((c) => legendaCredito.append(linhaLegenda(c.cor, c.nome, c.valor)));
      legendaCredito.append(linhaLegenda("#22c55e", "Crédito disponível", creditoDisponivel));
    }

    // Salário: cada despesa do mês desconta com sua cor; o resto é o saldo.
    const rendimentosMes = Number(dados.salario?.valor || 0)
      + soma(dados.entradas.filter((item) => item.categoria !== "Salário" && String(item.data).startsWith(mesCredito)));
    const itensGasto = [
      ...dados.despesas.filter((item) => String(item.vencimento).startsWith(mesCredito))
        .map((item) => ({ nome: item.descricao, valor: Number(item.valor || 0) })),
      ...dados.saidas.filter((item) => String(item.data).startsWith(mesCredito))
        .map((item) => ({ nome: item.descricao, valor: Number(item.valor || 0) })),
    ].map((item, i) => ({ ...item, cor: coresItens[(i + 1) % coresItens.length] }));
    const gastosMes = itensGasto.reduce((t, item) => t + item.valor, 0);
    const saldoMes = rendimentosMes - gastosMes;
    $("saldoMesNovo").textContent = dinheiro(rendimentosMes);
    pintarRodinha($("graficoRendimentosNovo"),
      [...itensGasto, { cor: "#22c55e", valor: Math.max(0, saldoMes) }]);
    const legendaSalario = $("listaLegendaSalario");
    if (legendaSalario) {
      legendaSalario.innerHTML = "";
      legendaSalario.append(linhaLegenda("#7b5ea7", "Salário", rendimentosMes));
      legendaSalario.append(linhaLegenda("#ef4444", "Despesas do mês", gastosMes));
      itensGasto.forEach((item) => legendaSalario.append(linhaLegenda(item.cor, item.nome, item.valor)));
      legendaSalario.append(linhaLegenda("#22c55e", "Saldo restante", saldoMes));
    }

    renderizarCalendarioEHistorico();
    const mesAtualPrevisao = hojeISO().slice(0, 7);
    renderizarPrevisao(
      soma(dados.entradas.filter((item) => String(item.data).startsWith(mesAtualPrevisao))),
      soma(dados.saidas.filter((item) => String(item.data).startsWith(mesAtualPrevisao))),
      soma(parcelasDoMes(mesAtualPrevisao))
    );
  }

  function renderizarCalendarioEHistorico() {
    const mes = $("calendarioMes")?.value || hojeISO().slice(0, 7);
    const filtro = $("calendarioFiltro")?.value || "todos";
    const eventosParcelas = parcelasDoMes(mes).map((item) => ({
      descricao: item.titulo, valor: item.valor, data: item.data, categoria: "Parcela", tipo: "parcela",
    }));
    const jaTemSalarioNoMes = dados.entradas.some((item) => item.categoria === "Salário" && String(item.data).startsWith(mes));
    const eventosSalario = !jaTemSalarioNoMes && dados.salario?.primeiroPagamento?.startsWith(mes)
      ? [{ descricao: dados.salario.descricao || "Salário", valor: dados.salario.valor, data: dados.salario.primeiroPagamento, categoria: "Salário", tipo: "salario" }]
      : [];
    let eventos = [...movimentacoes(), ...eventosParcelas, ...eventosSalario]
      .filter((item) => String(item.data).startsWith(mes));
    if (filtro !== "todos") eventos = eventos.filter((item) => item.tipo === filtro);
    preencherLista(
      "listaEventosCalendario",
      eventos.map((item) => ({
        titulo: item.descricao,
        detalhe: String(item.data).split("-").reverse().join("/"),
        html: itemHTML(item.descricao, "", item.valor, item.tipo),
      })),
      "Nenhum evento cadastrado."
    );
    const grid = $("calendarioGrid");
    if (grid) {
      const [ano, mesNumero] = mes.split("-").map(Number);
      const primeiroDia = new Date(ano, mesNumero - 1, 1);
      const inicioGrade = new Date(ano, mesNumero - 1, 1 - primeiroDia.getDay());
      const hoje = hojeISO();
      let html = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
        .map((dia) => `<div class="calendar-weekday">${dia}</div>`).join("");
      for (let i = 0; i < 42; i++) {
        const data = new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i);
        const iso = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
        const doMes = data.getMonth() === mesNumero - 1;
        const pontos = eventos.filter((item) => String(item.data) === iso)
          .slice(0, 4)
          .map((item) => `<span class="dia-ponto ponto-${item.tipo}"></span>`).join("");
        html += `<div class="calendar-day${doMes ? "" : " fora-do-mes"}${iso === hoje ? " hoje" : ""}"><span class="dia-numero">${data.getDate()}</span><span class="dia-eventos">${pontos}</span></div>`;
      }
      grid.innerHTML = html;
    }

    const filtroHistorico = $("historicoFiltro")?.value || "todos";
    const mesHistorico = $("historicoMes")?.value;
    let historico = movimentacoes();
    if (filtroHistorico !== "todos") historico = historico.filter((item) => item.tipo === filtroHistorico);
    if (mesHistorico) historico = historico.filter((item) => String(item.data).startsWith(mesHistorico));
    preencherLista(
      "listaHistorico",
      historico.map((item) => ({
        titulo: item.descricao,
        detalhe: `${item.categoria || item.tipo} • ${String(item.data).split("-").reverse().join("/")}`,
        html: itemHTML(item.descricao, "", item.valor, item.tipo),
      })),
      "Seu histórico aparecerá aqui."
    );
  }

  function renderizarPrevisao(entradas, saidas, parcelas) {
    const salario = Number(dados.salario?.valor || 0);
    const entradasPrevistas = entradas + (dados.entradas.some((item) => item.categoria === "Salário" && String(item.data).startsWith(hojeISO().slice(0,7))) ? 0 : salario);
    $("previsaoEntradas").textContent = dinheiro(entradasPrevistas);
    $("previsaoSaidas").textContent = dinheiro(saidas);
    $("previsaoParcelas").textContent = dinheiro(parcelas);
    $("previsaoSaldo").textContent = dinheiro(entradasPrevistas - saidas - parcelas);
    preencherLista(
      "listaPrevisao",
      [{
        titulo: "Próximo mês",
        detalhe: "Estimativa com salário, saídas e parcelas atuais",
        html: itemHTML("Próximo mês", "", entradasPrevistas - saidas - parcelas, "entrada"),
      }],
      "Suas previsões aparecerão aqui."
    );
  }

  // Abas do painel (navegação superior e abas inferiores sincronizadas)
  document.querySelectorAll(".dashboard-nav [data-tab], .bottom-nav [data-tab]").forEach((botao) => {
    botao.addEventListener("click", () => {
      document.querySelectorAll(".dashboard-nav [data-tab], .bottom-nav [data-tab]").forEach((item) =>
        item.classList.toggle("active", item.dataset.tab === botao.dataset.tab)
      );
      document.querySelectorAll(".dashboard-panel").forEach((painel) =>
        painel.classList.toggle("active", painel.id === botao.dataset.tab)
      );
    });
  });

  document.querySelectorAll("[data-ir-para]").forEach((botao) => {
    botao.addEventListener("click", () => {
      document.querySelector(`.dashboard-nav [data-tab="${botao.dataset.irPara}"]`)?.click();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  $("periodo")?.addEventListener("change", renderizar);
  $("mesAnterior")?.addEventListener("click", () => mudarMesSelecionado(-1));
  $("mesProximo")?.addEventListener("click", () => mudarMesSelecionado(1));
  $("formInicioSalario")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const anterior = structuredClone(dados);
    dados.salario = {
      valor: Number($("inicioSalario").value || 0),
      diaPagamento: dados.salario?.diaPagamento || 5,
      primeiroPagamento: dados.salario?.primeiroPagamento || hojeISO(),
      descricao: dados.salario?.descricao || "Salário mensal",
    };
    preencherSalario();
    await salvar("mensagemInicioSalario", anterior);
  });
  $("formInicioLimite")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const anterior = structuredClone(dados);
    dados.limiteCredito = Number($("inicioLimite").value || 0);
    await salvar("mensagemInicioLimite", anterior);
  });
  $("mesFatura")?.addEventListener("change", renderizar);
  $("calendarioMes")?.addEventListener("change", renderizar);
  $("calendarioFiltro")?.addEventListener("change", renderizar);
  $("historicoMes")?.addEventListener("change", renderizar);
  $("historicoFiltro")?.addEventListener("change", renderizar);

  $("formLimiteCredito")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const anterior = structuredClone(dados);
    dados.limiteCredito = Number($("limiteCredito").value || 0);
    await salvar(null, anterior);
  });

  $("formSalario")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const anterior = structuredClone(dados);
    dados.salario = {
      valor: Number($("salario").value),
      diaPagamento: Number($("dataPagamentoSalario").value),
      primeiroPagamento: $("primeiroPagamento").value,
      descricao: $("descricaoSalario").value.trim(),
    };
    await salvar("mensagemSalario", anterior);
  });

  function ligarFormulario(formId, mensagemId, montar) {
    $(formId)?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const anterior = structuredClone(dados);
      montar();
      if (await salvar(mensagemId, anterior)) event.target.reset();
    });
  }

  ligarFormulario("formEntrada", "mensagemEntrada", () => {
    dados.entradas.push({
      id: novoId(),
      descricao: $("entradaDescricao").value.trim(),
      valor: Number($("entradaValor").value),
      data: $("entradaData").value,
      categoria: $("entradaCategoria").value,
      sentimento: $("entradaSentimento").value,
    });
  });

  ligarFormulario("formSaida", "mensagemSaida", () => {
    dados.saidas.push({
      id: novoId(),
      descricao: $("saidaDescricao").value.trim(),
      valor: Number($("saidaValor").value),
      data: $("saidaData").value,
      categoria: $("saidaCategoria").value,
      sentimento: $("saidaSentimento").value,
    });
  });

  // Teclado aberto: esconde as abas de baixo e mostra o campo
  document.addEventListener("focusin", (event) => {
    if (event.target.matches("input, select, textarea")) {
      document.body.classList.add("teclado-aberto");
      setTimeout(() => event.target.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
    }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!document.activeElement?.matches("input, select, textarea")) {
        document.body.classList.remove("teclado-aberto");
      }
    }, 100);
  });

  // Mostra a foto escolhida no círculo na hora, antes de salvar
  $("perfilFotoInput")?.addEventListener("change", () => {
    const arquivo = $("perfilFotoInput").files?.[0];
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    ["perfilAvatar", "userAvatar", "perfilNavFoto"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = "";
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Foto do perfil";
      el.append(img);
    });
  });

  $("formPerfil")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const anterior = structuredClone(dados);
    dados.perfil = dados.perfil || { nome: "", foto: "" };
    dados.perfil.nome = $("perfilNomeInput").value.trim();
    const arquivo = $("perfilFotoInput").files?.[0];
    if (arquivo) {
      dados.perfil.foto = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const tamanho = 256;
          const canvas = document.createElement("canvas");
          canvas.width = tamanho; canvas.height = tamanho;
          const ctx = canvas.getContext("2d");
          const lado = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tamanho, tamanho);
          URL.revokeObjectURL(img.src);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => resolve(dados.perfil.foto || "");
        img.src = URL.createObjectURL(arquivo);
      });
    }
    await salvar("mensagemPerfil", anterior);
  });

  ligarFormulario("formDespesa", "mensagemDespesa", () => {
    dados.despesas.push({
      id: novoId(),
      descricao: $("despesaDescricao").value.trim(),
      valor: Number($("despesaValor").value),
      vencimento: $("despesaVencimento").value,
      categoria: $("despesaCategoria").value,
      status: $("despesaStatus").value,
    });
  });

  // Prévia instantânea: ao digitar o valor e a quantidade, já mostra o valor
  // de cada parcela e gera a lista com os meses (1ª no mês do primeiro
  // vencimento, 2ª no mês seguinte, e assim por diante).
  function atualizarValorParcela() {
    const total = Number($("parcelaValorTotal")?.value || 0);
    const quantidade = Math.min(12, Math.max(0, Number($("parcelaQuantidade")?.value || 0)));
    const valorMes = quantidade > 0 ? total / quantidade : 0;
    if ($("parcelaValorMes")) $("parcelaValorMes").textContent = dinheiro(valorMes);
    const lista = $("parcelaPreviewLista");
    if (!lista) return;
    lista.innerHTML = "";
    if (!(total > 0) || !quantidade) return;
    const primeiroVencimento = $("parcelaPrimeiroVencimento")?.value || hojeISO();
    for (let i = 0; i < quantidade; i++) {
      const vencimento = dataDaParcela(primeiroVencimento, i);
      if (!vencimento) continue;
      const item = document.createElement("li");
      const rotulo = document.createElement("span");
      rotulo.textContent = `${i + 1}/${quantidade} • ${mesAno(vencimento)}`;
      const valor = document.createElement("strong");
      valor.textContent = dinheiro(valorMes);
      item.append(rotulo, valor);
      lista.append(item);
    }
  }
  // Datas já preenchidas com hoje para a prévia mostrar os meses na hora;
  // o cliente pode trocar o primeiro vencimento e a lista se refaz.
  if ($("parcelaDataCompra") && !$("parcelaDataCompra").value) $("parcelaDataCompra").value = hojeISO();
  if ($("parcelaPrimeiroVencimento") && !$("parcelaPrimeiroVencimento").value) {
    $("parcelaPrimeiroVencimento").value = hojeISO();
  }
  $("parcelaValorTotal")?.addEventListener("input", atualizarValorParcela);
  $("parcelaQuantidade")?.addEventListener("input", atualizarValorParcela);
  $("parcelaQuantidade")?.addEventListener("change", atualizarValorParcela);
  $("parcelaPrimeiroVencimento")?.addEventListener("input", atualizarValorParcela);
  $("parcelaPrimeiroVencimento")?.addEventListener("change", atualizarValorParcela);
  atualizarValorParcela();

  ligarFormulario("formParcela", "mensagemParcela", () => {
    dados.parcelas.push({
      id: novoId(),
      produto: $("parcelaProduto").value.trim(),
      valorTotal: Number($("parcelaValorTotal").value),
      quantidade: Number($("parcelaQuantidade").value),
      dataCompra: $("parcelaDataCompra").value,
      primeiroVencimento: $("parcelaPrimeiroVencimento").value,
      metodo: $("parcelaMetodo").value,
      observacao: $("parcelaObservacao")?.value.trim() || "",
      parcelasPagas: Math.min(
        Number($("parcelaQuantidade").value || 0),
        Math.max(0, Number($("parcelaJaPagas")?.value || 0))
      ),
    });
  });
  // Depois de salvar, o formulário limpa: repõe as datas de hoje e a prévia.
  $("formParcela")?.addEventListener("reset", () => {
    setTimeout(() => {
      if ($("parcelaDataCompra")) $("parcelaDataCompra").value = hojeISO();
      if ($("parcelaPrimeiroVencimento")) $("parcelaPrimeiroVencimento").value = hojeISO();
      atualizarValorParcela();
    }, 0);
  });

  document.addEventListener("click", async (event) => {
    const topoCompra = event.target.closest(".compra-topo");
    if (topoCompra) {
      const corpo = topoCompra.nextElementSibling;
      const aberto = corpo.classList.toggle("hidden") === false;
      topoCompra.setAttribute("aria-expanded", String(aberto));
      topoCompra.classList.toggle("aberto", aberto);
      return;
    }
    const botaoPagar = event.target.closest("[data-pagar-parcela]");
    if (botaoPagar) {
      const compra = dados.parcelas.find((item) => item.id === botaoPagar.dataset.pagarParcela);
      if (compra && Number(compra.parcelasPagas || 0) < Number(compra.quantidade || 0)) {
        const anterior = structuredClone(dados);
        compra.parcelasPagas = Number(compra.parcelasPagas || 0) + 1;
        await salvar(null, anterior);
      }
      return;
    }
    const botao = event.target.closest("[data-excluir]");
    if (!botao) return;
    const [tipo, id] = botao.dataset.excluir.split(":");
    const colecao = { entrada: "entradas", saida: "saidas", despesa: "despesas", parcela: "parcelas" }[tipo];
    if (!colecao) return;
    if (!window.confirm("Excluir este lançamento?")) return;
    const anterior = structuredClone(dados);
    dados[colecao] = dados[colecao].filter((item) => item.id !== id);
    await salvar(null, anterior);
  });

  supabase.auth.onAuthStateChange((_evento, session) => {
    usuario = session?.user || null;
    if (usuario) carregar();
    else {
      dados = dadosVazios();
      carregado = false;
      renderizar();
    }
  });

  supabase.auth.getSession().then(({ data }) => {
    usuario = data.session?.user || null;
    if (usuario) carregar();
    else renderizar();
  });
});
