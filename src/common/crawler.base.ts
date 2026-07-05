import puppeteer, { Browser, BrowserContext, Frame, Page } from "puppeteer";
import { ConfigService } from "./config.service";
import { logger } from "./logger";
import { sleep } from "./sleep.helper";

const configService = new ConfigService();

export interface TimeoutOptions {
  timeoutWaitForElement: number;
  timeoutWaitForNavigation: number;
}

export abstract class CrawlerBase {
  public readonly browserOptions;
  protected readonly timeoutOptions: TimeoutOptions;

  protected credentials: {
    password: string;
    email: string;
  };

  public browser: Browser | undefined;

  public browserContext!: BrowserContext;

  public page!: Page;

  public context!: Frame;

  constructor(
    public readonly configService: ConfigService,
    //public readonly logger: winston.Logger,
    //public readonly params?: any,
  ) {
    this.timeoutOptions = {
      timeoutWaitForElement: 15000,
      timeoutWaitForNavigation: 180000,
    };

    this.credentials = {
      email: this.configService.getEmail(),
      password: this.configService.getPassword(),
    };

    if (this.configService.isDevelopmentEnv() == true) {
      this.browserOptions = {
        headless: false,
        args: [
          "--window-size=1920,1080",
          "--start-maximized",
          "--disable-gpu",
          "--disable-dev-shm-usage",
          "--disable-setuid-sandbox",
          "--no-sandbox",
        ],
        ignoreDefaultArgs: ["--disable-extensions"],
        devtools: false,
      };
    }
  }

  public abstract run(options: unknown): Promise<any>;

  async sleep(milliseconds: number): Promise<unknown> {
    return await sleep(milliseconds);
  }

  async waitForSelector(
    context: Page | Frame,
    selector: string,
    options?: any,
  ): Promise<void> {
    await context.waitForFunction(
      (selector) => {
        return document.querySelectorAll(selector).length > 0;
      },
      options,
      selector,
    );
  }

  async start(url: string): Promise<void> {
    if (this.credentials.email == "" || this.credentials.password == "") {
      await this.end();
      return;
    }

    const browser = await this.setBrowser();

    browser.on("disconnected", () => {
      this.browser = undefined;
    });

    const pages = await this.browserContext.pages();
    this.page = pages[0] ?? (await this.browserContext.newPage());

    await this.page.setViewport({ width: 1920, height: 1080 });

    const session = await this.page.createCDPSession();

    session.once("Browser.downloadWillBegin", () => {
      logger.info("download started");
    });
    session.once(
      "Browser.downloadProgress",
      (event: {
        guid: string;
        totalBytes: number;
        receivedBytes: number;
        state: string;
      }): void => {
        if (event.state == "completed" || event.state == "canceled")
          logger.info({ state: event.state }, "download finished");
      },
    );

    this.page = await this.setNewPageConfig(this.page, url);

    this.context = this.page.mainFrame() as Frame;
  }

  async setBrowser(): Promise<Browser> {
    this.browser = await puppeteer.launch({
      defaultViewport: null,
      args: [
        "--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_14_1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/73.0.3683.75 Safari/537.36",
        ...(this.browserOptions?.args ?? []),
      ],
      ...this.browserOptions,
    });
    this.browserContext = this.browser.defaultBrowserContext();

    return this.browser;
  }

  async setDefaultLanguage(page: Page): Promise<void> {
    if (page.isClosed()) return;
    await page.setExtraHTTPHeaders({
      "Accept-Language": "pt-br",
    });
  }

  async setNewPageConfig(page: Page, url: string): Promise<Page> {
    await this.setDefaultLanguage(page);

    await page.setViewport({ width: 1920, height: 1080 });

    await Promise.all([
      page.goto(url, {
        timeout: this.timeoutOptions.timeoutWaitForNavigation,
      }),
      page.waitForNavigation({
        waitUntil: "networkidle0",
        timeout: this.timeoutOptions.timeoutWaitForNavigation,
      }),
    ]).catch((err) => {
      throw err;
    });

    await page.setGeolocation({
      latitude: -23.55052,
      longitude: -46.633309,
      accuracy: 100,
    });

    return page;
  }

  async end(): Promise<void> {
    if (!this.browser) return;

    try {
      logger.info("browser is closing");
      this.browser.removeAllListeners("disconnected");
    } catch (err) {}

    try {
      const pages = await this.browser.pages();
      for (const page of pages) {
        try {
          if (!page.isClosed()) {
            await page.close();
          }
        } catch {}
      }
    } catch (err) {}

    try {
      await this.browser.close();
    } catch (err) {}

    try {
      const proc = this.browser.process();
      if (proc && proc.exitCode === null) {
        proc.kill("SIGKILL");
      }
    } catch (err) {}

    this.browser = undefined;
  }

  async typeText(
    selector: string,
    text: string,
    context: any = this.context,
    trier = 0,
  ): Promise<void> {
    if (trier >= 5) throw new Error("Tried typing 5 times");
    await context.waitForSelector(selector, {
      timeout: 120000,
    });

    logger.debug({ selector, text }, "typing text into element");

    if (typeof context.goto == "function") {
      //context = page
      await context.type(selector, text, { delay: 100, timeout: 120000 });
    } else {
      //context = frame
      await context.locator(selector).fill(text, { delay: 100 });
    }

    await this.sleep(1000);

    const texto = await context.evaluate((selector: string) => {
      return (
        (document.querySelector(selector) as HTMLInputElement)?.value?.trim() ??
        ""
      );
    }, selector);

    if (texto != text) {
      logger.warn({ expected: text, found: texto }, "text mismatch, retrying");
      await context.evaluate((selector: string) => {
        (document.querySelector(selector) as HTMLInputElement).value = "";
      }, selector);

      await sleep(500);
      await this.typeText(selector, text, context, ++trier);
    }
  }
}
