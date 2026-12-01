import { loadDatabaseUrl, loadMaposConfig, loadPlanningConfig } from './config/env.config'
import { DATA_DIR } from './consts'
import { CatalogRepository } from './modules/catalog/catalog.repository'
import { LaunchService } from './modules/launch/launch.service'
import { LaunchRegistryRepository } from './modules/launch/launch-registry.repository'
import { PlanValidator } from './modules/launch/plan-validator'
import { MaposHttpClient } from './modules/mapos/mapos-http.client'
import { MaposNfceService } from './modules/mapos/mapos-nfce.service'
import { MaposSalesService } from './modules/mapos/mapos-sales.service'
import { MaposSessionService } from './modules/mapos/mapos-session.service'
import { NfceService } from './modules/nfce/nfce.service'
import { FeeSettingsRepository } from './modules/planning/fee-settings.repository'
import { PlanRepository } from './modules/planning/plan.repository'
import { PlanReviewService } from './modules/planning/plan-review.service'
import { SaleComposer } from './modules/planning/sale-composer'
import { SalePlannerService } from './modules/planning/sale-planner.service'
import { EntryClassifierService } from './modules/statements/entry-classifier.service'
import { PdfReaderService } from './modules/statements/pdf-reader.service'
import { StatementInboxRepository } from './modules/statements/statement-inbox.repository'
import { StatementsService } from './modules/statements/statements.service'
import type { DocumentStore } from './modules/storage/document-store'
import { FileDocumentStore } from './modules/storage/file-document.store'
import { PostgresDocumentStore } from './modules/storage/postgres-document.store'

interface MaposModule {
  session: MaposSessionService
  sales: MaposSalesService
  nfce: MaposNfceService
  nfceEmail: string
}

export class AppModule {
  private mapos?: MaposModule

  constructor(readonly store: DocumentStore) {}

  static create(): AppModule {
    const databaseUrl = loadDatabaseUrl()

    return new AppModule(
      databaseUrl ? new PostgresDocumentStore(databaseUrl) : new FileDocumentStore(DATA_DIR),
    )
  }

  plans(): PlanRepository {
    return new PlanRepository(this.store)
  }

  launchRegistry(): LaunchRegistryRepository {
    return new LaunchRegistryRepository(this.store)
  }

  statementInbox(): StatementInboxRepository {
    return new StatementInboxRepository(this.store)
  }

  statements(): StatementsService {
    const { ownPayers } = loadPlanningConfig()

    return new StatementsService(new PdfReaderService(), new EntryClassifierService(ownPayers))
  }

  async planner(): Promise<SalePlannerService> {
    const fees = await new FeeSettingsRepository(this.store).load()

    return new SalePlannerService(new SaleComposer(await this.catalog()), fees)
  }

  async planReview(): Promise<PlanReviewService> {
    return new PlanReviewService(
      this.plans(),
      this.launchRegistry(),
      new SaleComposer(await this.catalog()),
    )
  }

  async launcher(): Promise<LaunchService> {
    const catalog = await this.catalog()

    return new LaunchService(
      new PlanValidator(catalog),
      new SaleComposer(catalog),
      this.launchRegistry(),
      this.maposModule().sales,
    )
  }

  nfce(): NfceService {
    return new NfceService(this.maposModule().nfce, this.launchRegistry())
  }

  maposSession(): MaposSessionService {
    return this.maposModule().session
  }

  nfceEmail(): string {
    return this.maposModule().nfceEmail
  }

  close(): Promise<void> {
    return this.store.close()
  }

  private catalog() {
    return new CatalogRepository(this.store).findAll()
  }

  private maposModule(): MaposModule {
    if (this.mapos) return this.mapos

    const env = loadMaposConfig()
    const http = new MaposHttpClient(env.baseUrl)

    this.mapos = {
      session: new MaposSessionService(http, { email: env.email, password: env.password }),
      sales: new MaposSalesService(http),
      nfce: new MaposNfceService(http),
      nfceEmail: env.nfceEmail,
    }

    return this.mapos
  }
}
