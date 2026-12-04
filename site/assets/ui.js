(function () {
  "use strict";
  var P = window.Precifica3D, CFG = window.P3D_CONFIG || {};
  var form = document.getElementById("form");
  if (!form) return;
  var CHAVE = "p3d-calc-v1";
  var brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var pct = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };

  function ler() {
    var e = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      e[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    return e;
  }
  function restaurar() {
    try {
      var s = JSON.parse(localStorage.getItem(CHAVE) || "null");
      if (!s) return;
      Object.keys(s).forEach(function (k) {
        var el = form.elements[k];
        if (!el) return;
        if (el.type === "checkbox") el.checked = !!s[k]; else el.value = s[k];
      });
    } catch (err) { /* armazenamento indisponível: segue com os padrões */ }
  }
  function salvar(e) { try { localStorage.setItem(CHAVE, JSON.stringify(e)); } catch (err) {} }

  function linhas(pares) {
    return pares.map(function (p) { return "<tr><td>" + p[0] + "</td><td>" + brl(p[1]) + "</td></tr>"; }).join("");
  }

  function render() {
    var e = ler(); salvar(e);
    var r = P.calcular(e), c = r.custo;
    document.getElementById("custoTotal").textContent = brl(c.total);
    document.getElementById("custoTabela").innerHTML = linhas([
      ["Filamento", c.material], ["Energia", c.energia], ["Desgaste da impressora", c.depreciacao],
      ["Manutenção", c.manutencao], ["Mão de obra", c.maoDeObra], ["Reserva para falhas", c.falhas], ["Embalagem", c.embalagem]
    ]);

    var validos = r.canais.filter(function (k) { return k.sugerido; });
    var menor = validos.reduce(function (a, b) { return !a || b.sugerido.preco < a.sugerido.preco ? b : a; }, null);
    var html = "<tr><th>Canal</th><th>Preço</th><th>Taxa</th><th>Lucro</th></tr>";
    r.canais.forEach(function (k) {
      if (!k.sugerido) { html += "<tr><td>" + k.nome + "</td><td colspan='3' class='neg'>margem impossível nesse canal</td></tr>"; return; }
      html += "<tr" + (k === menor ? " class='best'" : "") + "><td>" + k.nome + "</td><td>" + brl(k.sugerido.preco) +
        "</td><td>" + brl(k.sugerido.taxa) + "</td><td>" + brl(k.sugerido.lucro) + "</td></tr>";
    });
    document.getElementById("canaisTabela").innerHTML = html;
    document.getElementById("notaCanais").textContent = menor ?
      "Destacado: o canal em que a peça pode ser mais barata mantendo " + pct(parseFloat(e.margemPct) || 0) + " de margem." : "";

    var temAtual = parseFloat(String(e.precoAtual).replace(",", ".")) > 0;
    document.getElementById("atualBox").classList.toggle("hidden", !temAtual);
    if (temAtual) {
      var h = "<tr><th>Canal</th><th>Você recebe</th><th>Lucro</th><th>Margem</th></tr>";
      r.canais.forEach(function (k) {
        var a = k.noPrecoAtual;
        h += "<tr><td>" + k.nome + "</td><td>" + brl(a.recebe) + "</td><td class='" + (a.lucro < 0 ? "neg" : "") + "'>" +
          brl(a.lucro) + "</td><td class='" + (a.lucro < 0 ? "neg" : "") + "'>" + pct(a.margem) + "</td></tr>";
      });
      document.getElementById("atualTabela").innerHTML = h;
    }
  }

  function configurar() {
    var d = P.TABELAS.atualizadoEm.split("-");
    document.getElementById("dataTabelas").textContent = d[2] + "/" + d[1] + "/" + d[0];
    if (CFG.produtoUrl) {
      document.getElementById("ofertaBox").classList.remove("hidden");
      document.getElementById("ofertaTitulo").textContent = CFG.produtoNome + " — " + CFG.produtoPreco;
      document.getElementById("ofertaLink").href = CFG.produtoUrl;
    }
    if (CFG.recomendados && CFG.recomendados.length) {
      document.getElementById("recomendadosBox").classList.remove("hidden");
      document.getElementById("recomendados").innerHTML = CFG.recomendados.map(function (it) {
        return "<div class='card'><strong>" + it.nome + "</strong><p class='muted'>" + it.descricao +
          "</p><a class='cta secondary' rel='nofollow sponsored' href='" + it.url + "'>Ver na " + it.loja + "</a></div>";
      }).join("");
    }
  }

  restaurar(); configurar(); render();
  form.addEventListener("input", render);
  form.addEventListener("change", render);
})();
