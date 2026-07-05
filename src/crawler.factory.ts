import { ConfigService } from "./common/config.service";
import { CrawlerBase } from "./common/crawler.base";
import { DankeCrawler } from "./danke/danke.crawler";

type CrawlerCtor = new (configService: ConfigService) => CrawlerBase;

const crawlerRegistry = new Map<string, CrawlerCtor>([["danke", DankeCrawler]]);

export class CrawlerFactory {
  public static create(
    crawler: string,
    configService: ConfigService,
  ): CrawlerBase {
    const key = crawler.toLowerCase().trim();
    const CrawlerClass = crawlerRegistry.get(key);

    if (!CrawlerClass) {
      throw new Error(
        `Crawler "${crawler}" not found. Available: ${[...crawlerRegistry.keys()].join(", ")}`,
      );
    }

    return new CrawlerClass(configService);
  }
}
