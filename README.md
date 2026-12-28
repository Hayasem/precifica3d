# Precifica3D

Ferramentas gratuitas para quem imprime em 3D e vende as peças: calculadora de preço com as taxas da Shopee e do Mercado Livre, calculadora de resina, conversor e comparador de filamentos e guia de precificação.

- `site/` — o site estático publicado (sem etapa de build).
- `site/assets/calc.js` — toda a lógica de cálculo e as tabelas de taxas (com data de conferência).
- `site/assets/config.js` — link do produto pago, links de afiliado e e-mail de contato (campos vazios ficam ocultos).
- `tests/calc.test.js` — testes de cálculo: `node tests/calc.test.js`.
- `produto/` — planilha paga (não é publicada no site).
- `BACKLOG.md` — próximas ferramentas e guias, em ordem.

Operação: mantido por uma rotina semanal do Claude que confere as taxas das plataformas, roda os testes e publica melhorias neste repositório. A hospedagem (Cloudflare Pages) publica automaticamente cada push na branch `main`, usando `site` como pasta de saída.
