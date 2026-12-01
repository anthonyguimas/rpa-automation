# rpa-automation

Automação que lê os extratos bancários (Stone e Nubank), monta as vendas com o mínimo de itens por nota, lança no MapOS e emite as NFCe. Funciona pela linha de comando ou por um bot do Telegram.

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
- Vendas já lançadas ficam registradas (`data/output/launched.json` ou o banco) e nunca são lançadas ou emitidas duas vezes.

## Bot do Telegram

Mande os PDFs dos extratos no chat do bot. O banco é reconhecido pelo nome do arquivo ou pelo conteúdo.

1. **Gerar plano**: o bot responde com o `plano.csv` e uma mensagem por venda a conferir ou revisar, com os botões Aprovar e Descartar. Para mudar o valor de uma venda, responda a mensagem dela com o valor certo (ex.: `52,90`).
2. **Simular lançamento**: mostra o que seria lançado, as possíveis duplicadas (botão "É outra venda") e as vendas com erro. O botão **Lançar** só aparece quando não há erros.
3. **Simular NFCe** (depois de conferir o relatório financeiro no MapOS): mostra as notas a emitir, com os botões para emitir com ou sem e-mail.

Comandos: `/plano`, `/pendentes`, `/lancar`, `/nfce`, `/limpar` (descarta os extratos recebidos) e `/backup` (todos os dados em JSON).

O bot só responde aos chats em `TELEGRAM_ALLOWED_CHAT_IDS`. Com a lista vazia, ele responde informando o id do chat, para você liberar.

Para rodar no seu computador: `npm run bot` (busca as mensagens no Telegram, sem precisar de webhook).

## Dados

Sem `DATABASE_URL`, tudo fica em `data/` (catálogo, taxas, plano e vendas lançadas). Com `DATABASE_URL`, os mesmos documentos ficam na tabela `documents` do Postgres, tanto para o bot quanto para a linha de comando. `npm run push-data` envia os arquivos de `data/` para o banco.

## Deploy grátis (Render + Neon)

1. **Bot**: crie no [@BotFather](https://t.me/BotFather) com `/newbot` e guarde o token.
2. **Banco**: crie um projeto no [Neon](https://neon.com) e copie a connection string. Coloque em `DATABASE_URL` no `.env` e rode `npm run push-data`.
3. **Servidor**: no [Render](https://render.com), crie um Blueprint apontando para este repositório. O `render.yaml` cria o serviço web gratuito e pede as variáveis: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_CHAT_IDS`, `DATABASE_URL`, `BASE_URL`, `EMAIL`, `PASSWORD`, `NFCE_EMAIL` e `OWN_PAYERS`. O `TELEGRAM_WEBHOOK_SECRET` é gerado sozinho.
4. Ao subir, o bot registra o webhook em `RENDER_EXTERNAL_URL/telegram`.

No plano grátis o Render dorme depois de 15 minutos sem uso: a primeira mensagem demora cerca de 1 minuto para ter resposta.

## Configuração

1. `npm install`
2. Copie `.env.example` para `.env` e preencha.
3. Copie `data/catalog.example.json` para `data/catalog.json` com os produtos do MapOS (`id` é o id do produto no MapOS).
4. Para a linha de comando, coloque os extratos em `data/statements/`.

A pasta `data/` fica fora do git: ela guarda dados do cliente.

## Desenvolvimento

```
npm test
npm run lint
npm run format
npm run typecheck
```
