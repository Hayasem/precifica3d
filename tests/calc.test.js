const assert = require("assert");
const P = require("../site/assets/calc.js");

const base = {
  pesoG: 50, precoKg: 120, horas: 3, minutos: 0, potenciaW: 150, tarifaKwh: 1.0,
  valorImpressora: 4000, vidaUtilH: 5000, manutencaoH: 0.2, maoDeObraMin: 15, valorHora: 30,
  taxaFalhaPct: 10, embalagem: 2, margemPct: 20, impostoPct: 0,
  mlClassicoPct: 12, mlPremiumPct: 17, mlCustoUnidade: 6.5, mlFreteAcima: 0,
  diretaPct: 0, diretaFixo: 0, cpfAltoVolume: false, precoAtual: 0
};
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.006, `${msg}: ${a} != ${b}`);

// 1. Custo de produção, conferido à mão
const c = P.custoPeca(base);
close(c.material, 6.00, "material");
close(c.energia, 0.45, "energia");
close(c.depreciacao, 2.40, "depreciação");
close(c.manutencao, 0.60, "manutenção");
close(c.maoDeObra, 7.50, "mão de obra");
close(c.falhas, 1.695, "falhas");
close(c.total, 20.645, "total");

// 2. Preço sugerido na Shopee (faixa até R$ 79,99: 20% + R$ 4,50)
const r = P.calcular(base);
const shopee = r.canais.find(x => x.id === "shopee").sugerido;
close(shopee.preco, 41.91, "preço Shopee");
close(shopee.margem, 20.0, "margem Shopee");

// 3. Venda direta sem taxa
close(r.canais.find(x => x.id === "direta").sugerido.preco, 25.81, "preço direto");

// 4. Mercado Livre Clássico abaixo de R$ 79: 12% + R$ 6,50
const mlc = r.canais.find(x => x.id === "mlClassico").sugerido;
close(mlc.preco, Math.ceil((20.645 + 6.5) / (1 - 0.12 - 0.20) * 100) / 100, "preço ML Clássico");
assert.ok(mlc.margem >= 19.99, "margem ML Clássico");

// 5. Salto de faixa da Shopee: custo R$ 50 cai na faixa R$ 100–199,99
const faixas = P.faixasCanal("shopee", base);
const p = P.precoSugerido(50, faixas, 20, 0);
close(p, 106.07, "salto de faixa");
const rr = P.resultadoNoPreco(p, 50, faixas, 0);
assert.ok(rr.margem >= 19.99, "margem após salto");

// 6. Adicional de CPF com alto volume (+R$ 3)
const f2 = P.faixasCanal("shopee", Object.assign({}, base, { cpfAltoVolume: true }));
close(f2[0].fixo, 7.50, "fixo CPF alto volume");

// 7. Margem impossível devolve null (taxa + imposto + margem >= 100%)
assert.strictEqual(P.precoSugerido(10, faixas, 70, 20), null, "margem impossível");

// 8. Preço atual informado: lucro e margem no preço que o vendedor já pratica
const atual = P.calcular(Object.assign({}, base, { precoAtual: 35 })).canais.find(x => x.id === "shopee").noPrecoAtual;
close(atual.taxa, 0.2 * 35 + 4.5, "taxa no preço atual");
close(atual.lucro, 35 - 11.5 - 20.645, "lucro no preço atual");

// 9. Conversor de filamento: 1 kg de PLA 1,75 mm ≈ 335 m
const metros = P.gramasParaMetros(1000, 1.75, 1.24);
assert.ok(metros > 330 && metros < 340, `1 kg PLA = ${metros} m`);
close(P.metrosParaGramas(metros, 1.75, 1.24), 1000, "ida e volta");

console.log("Todos os testes passaram:", 9, "grupos");
