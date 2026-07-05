import { readFileSync } from "fs";
import { join } from "path";
import { ConfigService } from "./common/config.service";
import { CrawlerFactory } from "./crawler.factory";
import { logger } from "./common/logger";
import type { Sale } from "./danke/danke.crawler";

function loadSales(): Sale[] {
  const path = join(__dirname, "danke", "sale.json");
  try {
    return JSON.parse(readFileSync(path, "utf-8")) as Sale[];
  } catch (err) {
    logger.warn(
      { path, err: String(err) },
      "sale.json não encontrado ou inválido — copie o sale.example.json para sale.json",
    );
    return [];
  }
}

const configService = new ConfigService();
const crawler = CrawlerFactory.create("danke", configService);

const sigs = ["SIGINT", "SIGTERM", "SIGQUIT", "exit"];
sigs.forEach((sig) => {
  process.on(sig, async () => {
    await crawler.end();
    process.exit(0);
  });
});

(async () => {
  await crawler.run({ sales: loadSales() }).catch(console.error);
  await crawler.end();
})();
