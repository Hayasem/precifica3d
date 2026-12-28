/* Precifica3D — lógica de cálculo (sem dependências). Também roda no Node para testes. */
(function (root) {
  "use strict";

  // Tabelas conferidas em 04/12/2026. Atualizadas pela rotina semanal quando as plataformas mudam.
  var TABELAS = {
    atualizadoEm: "2026-12-27",
    shopee: {
      // Política de comissão para vendedores CNPJ e CPF (vigente desde 01/10/2026)
      faixas: [
        { min: 0, max: 79.99, pct: 0.20, fixo: 4.50 },
        { min: 80, max: 99.99, pct: 0.14, fixo: 16.00 },
        { min: 100, max: 199.99, pct: 0.14, fixo: 20.00 },
        { min: 200, max: Infinity, pct: 0.14, fixo: 26.00 }
      ],
      adicionalCpfAltoVolume: 3.00 // CPF com mais de 450 pedidos em 90 dias
    },
    mercadoLivre: {
      classico: { pctPadrao: 0.12, pctMin: 0.10, pctMax: 0.14 },
      premium: { pctPadrao: 0.17, pctMin: 0.15, pctMax: 0.19 },
      limiteCustoFixo: 79, // abaixo disso há custo por unidade (varia por peso/forma de envio)
      custoUnidadePadrao: 6.50
    }
  };

  function num(v, padrao) {
    var n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v;
    return isFinite(n) ? n : (padrao || 0);
  }

  // Custo de produção de uma peça
  function custoPeca(e) {
    var horas = num(e.horas) + num(e.minutos) / 60;
    var material = num(e.pesoG) / 1000 * num(e.precoKg);
    var energia = num(e.potenciaW) / 1000 * horas * num(e.tarifaKwh);
    var vida = num(e.vidaUtilH);
    var depreciacao = vida > 0 ? num(e.valorImpressora) / vida * horas : 0;
    var manutencao = num(e.manutencaoH) * horas;
    var maoDeObra = num(e.maoDeObraMin) / 60 * num(e.valorHora);
    var subtotal = material + energia + depreciacao + manutencao + maoDeObra;
    var falhas = subtotal * num(e.taxaFalhaPct) / 100;
    var embalagem = num(e.embalagem);
    var total = subtotal + falhas + embalagem;
    return {
      horas: horas, material: material, energia: energia, depreciacao: depreciacao,
      manutencao: manutencao, maoDeObra: maoDeObra, falhas: falhas, embalagem: embalagem, total: total
    };
  }

  // Faixas de taxa de cada canal: lista de {min, max, pct, fixo}
  function faixasCanal(canal, e) {
    if (canal === "shopee") {
      var extra = e.cpfAltoVolume ? TABELAS.shopee.adicionalCpfAltoVolume : 0;
      return TABELAS.shopee.faixas.map(function (f) {
        return { min: f.min, max: f.max, pct: f.pct, fixo: f.fixo + extra };
      });
    }
    if (canal === "mlClassico" || canal === "mlPremium") {
      var pct = num(canal === "mlClassico" ? e.mlClassicoPct : e.mlPremiumPct) / 100;
      var lim = TABELAS.mercadoLivre.limiteCustoFixo;
      return [
        { min: 0, max: lim - 0.01, pct: pct, fixo: num(e.mlCustoUnidade) },
        { min: lim, max: Infinity, pct: pct, fixo: num(e.mlFreteAcima) }
      ];
    }
    // venda direta (Pix, cartão, encomenda)
    return [{ min: 0, max: Infinity, pct: num(e.diretaPct) / 100, fixo: num(e.diretaFixo) }];
  }

  function taxaNoPreco(faixas, p) {
    for (var i = 0; i < faixas.length; i++) {
      if (p <= faixas[i].max + 1e-9) return faixas[i].pct * p + faixas[i].fixo;
    }
    var u = faixas[faixas.length - 1];
    return u.pct * p + u.fixo;
  }

  // Menor preço que entrega a margem desejada (lucro = margem × preço), depois de taxa e imposto
  function precoSugerido(custo, faixas, margemPct, impostoPct) {
    var m = margemPct / 100, imp = impostoPct / 100;
    var melhor = null;
    faixas.forEach(function (f) {
      var den = 1 - f.pct - imp - m;
      if (den <= 0) return;
      var p = (custo + f.fixo) / den;
      if (p < f.min) p = f.min;
      if (p > f.max) return;
      p = Math.ceil(p * 100 - 1e-6) / 100; // arredonda para cima sem erro de ponto flutuante
      if (melhor === null || p < melhor) melhor = p;
    });
    return melhor; // null = margem impossível nesse canal
  }

  function resultadoNoPreco(preco, custo, faixas, impostoPct) {
    var taxa = taxaNoPreco(faixas, preco);
    var imposto = preco * impostoPct / 100;
    var lucro = preco - taxa - imposto - custo;
    return { preco: preco, taxa: taxa, imposto: imposto, recebe: preco - taxa, lucro: lucro, margem: preco > 0 ? lucro / preco * 100 : 0 };
  }

  var CANAIS = [
    { id: "shopee", nome: "Shopee" },
    { id: "mlClassico", nome: "Mercado Livre Clássico" },
    { id: "mlPremium", nome: "Mercado Livre Premium" },
    { id: "direta", nome: "Venda direta" }
  ];

  function calcular(e) {
    var c = custoPeca(e);
    var canais = CANAIS.map(function (canal) {
      var faixas = faixasCanal(canal.id, e);
      var sug = precoSugerido(c.total, faixas, num(e.margemPct), num(e.impostoPct));
      var r = sug === null ? null : resultadoNoPreco(sug, c.total, faixas, num(e.impostoPct));
      var atual = num(e.precoAtual) > 0 ? resultadoNoPreco(num(e.precoAtual), c.total, faixas, num(e.impostoPct)) : null;
      return { id: canal.id, nome: canal.nome, sugerido: r, noPrecoAtual: atual };
    });
    return { custo: c, canais: canais };
  }

  // Conversor de filamento
  var DENSIDADES = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.07, TPU: 1.21, Nylon: 1.14 };
  function gramasParaMetros(g, diametroMm, densidade) {
    var r = diametroMm / 20; // raio em cm
    var gPorCm = Math.PI * r * r * densidade;
    return g / gPorCm / 100;
  }
  function metrosParaGramas(m, diametroMm, densidade) {
    var r = diametroMm / 20;
    return m * 100 * Math.PI * r * r * densidade;
  }

  // Calculadora de resina: custo de uma peça impressa em resina (MSLA).
  // Itens por bandeja (energia, tela, FEP, álcool, luvas) são divididos pelas peças da bandeja.
  function custoResina(e) {
    var pecas = Math.max(1, Math.floor(num(e.pecasBandeja, 1)));
    var horas = num(e.horas) + num(e.minutos) / 60;
    var conteudo = num(e.conteudoFrasco);
    var densidade = num(e.densidade, 1.1);
    var mlNoFrasco = e.unidadeFrasco === "g" ? (densidade > 0 ? conteudo / densidade : 0) : conteudo;
    var precoMl = mlNoFrasco > 0 ? num(e.precoFrasco) / mlNoFrasco : 0;
    var volumeTotal = num(e.volumeMl) * (1 + num(e.perdaPct) / 100);
    var resina = volumeTotal * precoMl;
    var energia = num(e.potenciaW) / 1000 * horas * num(e.tarifaKwh) / pecas;
    var vidaTela = num(e.vidaTelaH);
    var tela = vidaTela > 0 ? num(e.precoTela) / vidaTela * horas / pecas : 0;
    var vidaFep = num(e.vidaFep);
    var fep = vidaFep > 0 ? num(e.precoFep) / vidaFep / pecas : 0;
    var bandejasLitro = num(e.bandejasPorLitro);
    var alcool = bandejasLitro > 0 ? num(e.precoLitroAlcool) / bandejasLitro / pecas : 0;
    var unidadesCaixa = num(e.luvasNaCaixa);
    var luvas = unidadesCaixa > 0 ? num(e.precoCaixaLuvas) / unidadesCaixa * 2 * num(e.paresPorBandeja) / pecas : 0;
    var maoDeObra = num(e.maoDeObraMin) / 60 * num(e.valorHora);
    var subtotal = resina + energia + tela + fep + alcool + luvas + maoDeObra;
    var falhas = subtotal * num(e.taxaFalhaPct) / 100;
    var embalagem = num(e.embalagem);
    return {
      pecas: pecas, horas: horas, precoMl: precoMl, volumeTotal: volumeTotal,
      resina: resina, energia: energia, tela: tela, fep: fep, alcool: alcool, luvas: luvas,
      maoDeObra: maoDeObra, falhas: falhas, embalagem: embalagem, total: subtotal + falhas + embalagem
    };
  }

  // Comparador de filamentos: custo de filamento da mesma peça em rolos diferentes.
  // O fatiador mede volume; o peso muda com a densidade do material. Se a peça foi fatiada
  // com o perfil de um material (materialBase), o peso em outro material é peso × dens / densBase.
  function densidadeDe(m, padrao) {
    return DENSIDADES[m] || num(padrao, DENSIDADES.PLA);
  }
  function compararFilamentos(e) {
    var densBase = densidadeDe(e.materialBase, e.densidadeBase);
    var perda = 1 + num(e.perdaPct) / 100;
    var pesoBase = num(e.pesoG);
    var itens = (e.filamentos || []).map(function (f, i) {
      var dens = densidadeDe(f.material, f.densidade);
      var pesoRolo = num(f.pesoRoloG);
      var precoKg = pesoRolo > 0 ? num(f.precoRolo) / pesoRolo * 1000 : 0;
      var pesoPeca = densBase > 0 ? pesoBase * dens / densBase * perda : 0;
      return {
        indice: i, nome: f.nome || f.material, material: f.material, densidade: dens,
        precoKg: precoKg, pesoPecaG: pesoPeca, custoPeca: pesoPeca / 1000 * precoKg,
        pecasPorRolo: pesoPeca > 0 ? Math.floor(pesoRolo / pesoPeca + 1e-9) : 0,
        valido: pesoRolo > 0 && num(f.precoRolo) > 0
      };
    });
    var validos = itens.filter(function (x) { return x.valido; });
    var maisBarato = null;
    validos.forEach(function (x) { if (maisBarato === null || x.custoPeca < maisBarato.custoPeca) maisBarato = x; });
    itens.forEach(function (x) { x.diferenca = x.valido && maisBarato ? x.custoPeca - maisBarato.custoPeca : null; });
    return { itens: itens, maisBarato: maisBarato ? maisBarato.indice : null };
  }

  var api = {
    compararFilamentos: compararFilamentos,
    TABELAS: TABELAS, CANAIS: CANAIS, DENSIDADES: DENSIDADES, custoResina: custoResina,
    custoPeca: custoPeca, faixasCanal: faixasCanal, taxaNoPreco: taxaNoPreco,
    precoSugerido: precoSugerido, resultadoNoPreco: resultadoNoPreco, calcular: calcular,
    gramasParaMetros: gramasParaMetros, metrosParaGramas: metrosParaGramas
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Precifica3D = api;
})(this);
