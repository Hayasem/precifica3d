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

// 10. Calculadora de resina, conferida à mão
const resinaBase = {
  volumeMl: 25, perdaPct: 10, precoFrasco: 150, conteudoFrasco: 1000, unidadeFrasco: "g", densidade: 1.1,
  pecasBandeja: 4, horas: 4, minutos: 0, potenciaW: 70, tarifaKwh: 1.0,
  precoTela: 400, vidaTelaH: 2000, precoFep: 60, vidaFep: 30,
  precoLitroAlcool: 40, bandejasPorLitro: 8, precoCaixaLuvas: 40, luvasNaCaixa: 100, paresPorBandeja: 1,
  maoDeObraMin: 10, valorHora: 30, taxaFalhaPct: 10, embalagem: 2
};
const rz = P.custoResina(resinaBase);
close(rz.precoMl, 0.165, "preço por ml (frasco em gramas)");
close(rz.resina, 4.5375, "resina");
close(rz.energia, 0.07, "energia por peça");
close(rz.tela, 0.20, "desgaste da tela");
close(rz.fep, 0.50, "FEP");
close(rz.alcool, 1.25, "álcool isopropílico");
close(rz.luvas, 0.20, "luvas");
close(rz.maoDeObra, 5.00, "mão de obra");
close(rz.falhas, 1.17575, "falhas");
close(rz.total, 14.93325, "total resina");
// Frasco em ml: R$ 100 / 500 ml = R$ 0,20 por ml, sem depender da densidade
close(P.custoResina(Object.assign({}, resinaBase, { unidadeFrasco: "ml", precoFrasco: 100, conteudoFrasco: 500 })).precoMl, 0.20, "preço por ml (frasco em ml)");
// Peças por bandeja zerado conta como 1; vidas zeradas não geram divisão por zero
const rz0 = P.custoResina(Object.assign({}, resinaBase, { pecasBandeja: 0, vidaTelaH: 0, vidaFep: 0 }));
assert.strictEqual(rz0.pecas, 1, "bandeja mínima de 1 peça");
assert.ok(isFinite(rz0.total) && rz0.tela === 0 && rz0.fep === 0, "vidas zeradas");

// 11. Comparador de filamentos, conferido à mão (peça de 50 g fatiada com perfil de PLA)
const cmp = P.compararFilamentos({
  pesoG: 50, materialBase: "PLA", perdaPct: 0,
  filamentos: [
    { nome: "PLA", material: "PLA", precoRolo: 100, pesoRoloG: 1000 },
    { nome: "PETG", material: "PETG", precoRolo: 110, pesoRoloG: 1000 },
    { nome: "ABS", material: "ABS", precoRolo: 90, pesoRoloG: 1000 },
    { nome: "PLA 800 g", material: "PLA", precoRolo: 90, pesoRoloG: 800 },
    { nome: "vazio", material: "PLA", precoRolo: 0, pesoRoloG: 1000 }
  ]
});
const [cPla, cPetg, cAbs, cPla800, cVazio] = cmp.itens;
close(cPla.custoPeca, 5.00, "PLA custo por peça");
assert.strictEqual(cPla.pecasPorRolo, 20, "PLA peças por rolo");
close(cPetg.pesoPecaG, 50 * 1.27 / 1.24, "PETG pesa mais pela densidade");
close(cPetg.custoPeca, 50 * 1.27 / 1.24 / 1000 * 110, "PETG custo por peça");
assert.strictEqual(cPetg.pecasPorRolo, 19, "PETG peças por rolo");
close(cAbs.custoPeca, 50 * 1.04 / 1.24 / 1000 * 90, "ABS custo por peça");
assert.strictEqual(cAbs.pecasPorRolo, 23, "ABS peças por rolo");
close(cPla800.precoKg, 112.5, "rolo de 800 g: preço por kg");
close(cPla800.custoPeca, 5.625, "rolo de 800 g: custo por peça");
assert.strictEqual(cPla800.pecasPorRolo, 16, "rolo de 800 g: peças");
assert.strictEqual(cmp.maisBarato, 2, "ABS é o mais barato por peça");
close(cPla.diferenca, 5.00 - cAbs.custoPeca, "diferença para o mais barato");
assert.ok(!cVazio.valido && cVazio.diferenca === null, "rolo sem preço fica fora da comparação");
// Perda de 10% e peça fatiada com perfil de PETG
const cmp2 = P.compararFilamentos({ pesoG: 50, materialBase: "PETG", perdaPct: 10, filamentos: [{ material: "PLA", precoRolo: 100, pesoRoloG: 1000 }] });
close(cmp2.itens[0].pesoPecaG, 50 * 1.24 / 1.27 * 1.1, "conversão a partir do PETG com perda");
assert.strictEqual(cmp2.itens[0].nome, "PLA", "nome padrão é o material");

console.log("Todos os testes passaram:", 11, "grupos");
