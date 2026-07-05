import { config } from "dotenv";

const EMAIL = "EMAIL";
const PASSWORD = "PASSWORD";
const NODE_ENV = "NODE_ENV";
const BASE_URL = "BASE_URL";

export class ConfigService {
  constructor() {
    config();
  }

  private get(key: string): string {
    const value = process.env[key];

    if (!value) {
      throw new Error(`Environment variable ${key} not found.`);
    }

    return value.trim();
  }

  public getEmail(): string {
    try {
      return this.get(EMAIL);
    } catch {
      return "";
    }
  }

  public getPassword(): string {
    try {
      return this.get(PASSWORD);
    } catch {
      return "";
    }
  }

  public getBaseUrl(): string {
    return this.get(BASE_URL);
  }

  public isDevelopmentEnv(): boolean {
    return (
      this.get(NODE_ENV) === "development" || this.get(NODE_ENV) === "location"
    );
  }
}
