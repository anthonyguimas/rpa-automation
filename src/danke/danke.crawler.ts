import { CrawlerBase } from "../common/crawler.base";
import { logger } from "../common/logger";

export interface SaleItem {
  produto: string;
  quantidade: number;
  desconto?: number;
}

export type FormaPagamento =
  | "Dinheiro"
  | "Débito"
  | "Crédito"
  | "Pix"
  | "Boleto"
  | "Cheque";

export interface Sale {
  targetTotal?: number;
  items: SaleItem[];
  dataFatura?: string;
  formaPagamento?: FormaPagamento;
}

export interface RunOptions {
  sales?: Sale[];
}

interface SaleResult {
  sale: number;
  ok: boolean;
  finalTotal?: number;
  error?: string;
}

export class DankeCrawler extends CrawlerBase {
  async run(options: unknown) {
    const { sales = [] } = (options ?? {}) as RunOptions;

    await this.start(`${this.configService.getBaseUrl()}/index.php/mapos/login`);

    await this.login();

    const results: SaleResult[] = [];

    for (const [i, sale] of sales.entries()) {
      const saleNumber = i + 1;
      try {
        logger.info(
          { sale: saleNumber, totalSales: sales.length },
          "Processando venda",
        );

        await this.navigateToSalesPage();

        await this.startNewSale();

        const finalTotal = await this.fillProducts(
          sale.items,
          sale.targetTotal,
        );

        await this.finalizeSale(sale);

        results.push({ sale: saleNumber, ok: true, finalTotal });
      } catch (err) {
        logger.error(
          { sale: saleNumber, err },
          "Falha ao processar venda, seguindo para a próxima",
        );
        results.push({ sale: saleNumber, ok: false, error: String(err) });
      }
    }

    const succeeded = results.filter((r) => r.ok).length;
    logger.info(
      {
        total: results.length,
        succeeded,
        failed: results.length - succeeded,
        results,
      },
      "Resumo do processamento das vendas",
    );
  }

  async finalizeSale(sale: Sale): Promise<void> {
    const date = sale.dataFatura ?? this.todayBR();
    const paymentMethod = sale.formaPagamento ?? "Dinheiro";

    logger.info({ date, paymentMethod }, "Faturando a venda");

    await this.page.waitForSelector("#btn-faturar", { timeout: 15000 });
    await this.page.click("#btn-faturar");
    await this.sleep(1000);

    await this.page.waitForSelector("#vencimento", {
      visible: true,
      timeout: 15000,
    });

    await this.setDateInput("#vencimento", date);

    await this.sleep(1000);

    await this.page.click("#recebido");

    await this.sleep(1000);

    await this.page.waitForSelector("#recebimento", {
      visible: true,
      timeout: 15000,
    });

    await this.setDateInput("#recebimento", date);

    await this.sleep(1000);

    await this.page.waitForSelector("#formaPgto", {
      visible: true,
      timeout: 15000,
    });

    await this.page.select("#formaPgto", paymentMethod);

    await this.sleep(1000);

    await this.page.click("#faturar");

    await this.page.waitForNetworkIdle();
  }

  todayBR(): string {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, "0");
    const month = String(today.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}/${today.getFullYear()}`;
  }

  async setDateInput(selector: string, value: string): Promise<void> {
    await this.page.evaluate(
      (sel: string, val: string) => {
        const el = document.querySelector(sel) as HTMLInputElement | null;
        if (!el) return;
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      },
      selector,
      value,
    );
  }

  async login() {
    logger.info("Fazendo login");
    await this.waitForSelector(this.page, "#loginbox");

    await this.typeText('input[id="email"]', this.credentials.email, this.page);

    await this.sleep(1000);

    await this.typeText(
      'input[type="password"]',
      this.credentials.password,
      this.page,
    );

    await this.page.evaluate(() =>
      (<any>document.querySelector(".btn.btn-info.btn-large")).click(),
    );

    await this.page.waitForNetworkIdle();

    const loginError = await this.page.evaluate(
      () => document.querySelectorAll("#notification").length !== 0,
    );

    if (loginError) {
      logger.error("Erro nas credenciais");
    }
  }

  async navigateToSalesPage() {
    logger.info("Navegando para a página de vendas");

    await Promise.all([
      await this.page.goto(
        `${this.configService.getBaseUrl()}/index.php/vendas`,
      ),
      await this.page.waitForSelector('a[href*="vendas/adicionar"]'),
    ]);
  }

  async startNewSale() {
    logger.info("Iniciando nova venda");

    await this.page.evaluate(() =>
      (<any>(
        document.querySelectorAll('a[href*="vendas/adicionar"]')
      ))[0].click(),
    );

    await this.sleep(1000);

    await this.page.evaluate(() =>
      (<any>document.querySelectorAll("#btnContinuar")[0]).click(),
    );
  }

  async fillProducts(items: SaleItem[], targetTotal?: number): Promise<number> {
    logger.info(
      { itemCount: items.length, targetTotal },
      "Preenchendo produtos da venda",
    );

    await this.waitForSelector(this.page, "#produto");

    for (const item of items) {
      if (targetTotal != null) {
        const current = await this.readSaleTotal();
        if (current >= targetTotal - 0.001) {
          logger.info(
            { current, targetTotal },
            "Total alvo atingido, parando de adicionar produtos",
          );
          break;
        }
      }
      await this.addProduct(item);
    }

    const finalTotal = await this.readSaleTotal();

    if (targetTotal != null) {
      const difference = Number((targetTotal - finalTotal).toFixed(2));
      if (Math.abs(difference) < 0.01) {
        logger.info({ finalTotal }, "Total da venda confere com o alvo");
      } else {
        logger.error(
          { finalTotal, targetTotal, difference },
          "Total da venda nao confere com o alvo",
        );
        throw new Error(
          `Total da venda (${finalTotal}) nao confere com o alvo (${targetTotal}), diferenca de ${difference}`,
        );
      }
    }

    return finalTotal;
  }

  async addProduct(item: SaleItem): Promise<void> {
    logger.info(
      {
        produto: item.produto,
        quantidade: item.quantidade,
        desconto: item.desconto ?? 0,
      },
      "Adicionando produto",
    );

    const selected = await this.selectProduct(item.produto);
    logger.debug({ selected }, "Produto selecionado no autocomplete");

    if (item.desconto != null && item.desconto > 0) {
      await this.page.click('input[value="r"]');
      await this.clearInput("#desc");
      await this.typeText("#desc", item.desconto.toFixed(2), this.page);
    }

    await this.clearInput("#quantidade");
    await this.typeText("#quantidade", String(item.quantidade), this.page);

    const previousTotal = await this.readSaleTotalRaw();

    await this.page.click('button[id="btnAdicionarProduto"]');

    await this.page
      .waitForFunction(
        (previous: string) => {
          const rows = Array.from(document.querySelectorAll("#tblProdutos tr"));
          const row = rows.find((r) =>
            (r.textContent ?? "").includes("Total Venda:"),
          );
          const cell = row?.querySelectorAll("td")?.[1];
          return (cell?.textContent ?? "").trim() !== previous;
        },
        { timeout: 30000 },
        previousTotal,
      )
      .catch(() =>
        logger.warn(
          { produto: item.produto },
          "Total Venda não mudou após adicionar o produto",
        ),
      );

    await this.sleep(500);
  }

  async selectProduct(produto: string): Promise<string> {
    logger.info("Selecionando produto");

    await this.clearInput("#produto");
    await this.typeText("#produto", produto, this.page);

    const menuSelector =
      "ul.ui-autocomplete.ui-menu.ui-widget.ui-widget-content.ui-corner-all";

    await this.page.waitForFunction(
      (selector: string) => {
        const isVisible = (el: HTMLElement) =>
          !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);

        const menu = Array.from(
          document.querySelectorAll<HTMLElement>(selector),
        ).find(isVisible);
        return !!menu && menu.querySelectorAll("li.ui-menu-item").length > 0;
      },
      { timeout: 15000 },
      menuSelector,
    );

    const selected = await this.page.evaluate(
      (name: string, selector: string) => {
        const norm = (s: string) => s.toLowerCase().trim();
        const target = norm(name);
        const isVisible = (el: HTMLElement) =>
          !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);

        const menu = Array.from(
          document.querySelectorAll<HTMLElement>(selector),
        ).find(isVisible);
        if (!menu) return null;

        const options = Array.from(
          menu.querySelectorAll<HTMLElement>("li.ui-menu-item a"),
        );

        const optionName = (el: HTMLElement) =>
          norm((el.textContent ?? "").split("|")[0]);

        const chosen =
          options.find((el) => optionName(el) === target) ??
          options.find((el) => optionName(el).startsWith(target)) ??
          options.find((el) => norm(el.textContent ?? "").includes(target));

        if (!chosen) return null;

        chosen.click();
        return chosen.textContent ?? "";
      },
      produto,
      menuSelector,
    );

    if (selected == null) {
      throw new Error(`Produto não encontrado no autocomplete: ${produto}`);
    }

    return selected;
  }

  async readSaleTotalRaw(): Promise<string> {
    return this.page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll("#tblProdutos tr"));
      const row = rows.find((r) =>
        (r.textContent ?? "").includes("Total Venda:"),
      );
      if (!row) return "";
      const cells = row.querySelectorAll("td");
      return (cells[1]?.textContent ?? "").trim();
    });
  }

  async readSaleTotal(): Promise<number> {
    return this.parseCurrency(await this.readSaleTotalRaw());
  }

  parseCurrency(text: string): number {
    if (!text) return 0;

    let cleaned = text.replace(/[^\d.,-]/g, "");

    if (cleaned.includes(",") && cleaned.includes(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else if (cleaned.includes(",")) {
      cleaned = cleaned.replace(",", ".");
    }

    const value = Number.parseFloat(cleaned);
    return Number.isNaN(value) ? 0 : value;
  }

  async clearInput(selector: string): Promise<void> {
    await this.page.evaluate((s: string) => {
      const el = document.querySelector(s) as HTMLInputElement | null;
      if (el) el.value = "";
    }, selector);
  }
}
