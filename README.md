# rpa-automation

Automação que lê os extratos bancários (Stone e Nubank), monta as vendas com o mínimo de itens por nota, lança no MapOS e emite as NFCe.

## Fluxo

```
npm run plan                → lê data/statements/*.pdf e gera data/output/plan.json + plan.csv
(ajuste no plan.json as vendas "check" e "review" e troque o status para "ok")
npm run launch              → simula: valida o plano e mostra o que seria lançado
npm run launch -- --confirm → lança e fatura as vendas "ok"
(validação do relatório financeiro no MapOS)
npm run nfce                → simula a emissão
npm run nfce -- --confirm   → emite as NFCe (use --no-email para não enviar por e-mail)
```

- `plan` não sobrescreve um plano existente sem `--overwrite`.
- Uma venda "ok" sem `items` tem a composição refeita a partir do `saleAmount` na hora do `launch`.
- Vendas já lançadas ficam em `data/output/launched.json` e nunca são lançadas ou emitidas duas vezes.

## Configuração

1. `npm install`
2. Copie `.env.example` para `.env` e preencha.
3. Copie `data/catalog.example.json` para `data/catalog.json` com os produtos do MapOS (`id` é o id do produto no MapOS).
4. Coloque os extratos em `data/statements/` com `stone` ou `nubank` no nome do arquivo.

A pasta `data/` fica fora do git: ela guarda dados do cliente.

## Desenvolvimento

```
npm test
npm run lint
npm run format
npm run typecheck
```
