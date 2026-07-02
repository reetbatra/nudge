import DodoPayments from "dodopayments";
import { Webhook } from "standardwebhooks";

let client: DodoPayments | null = null;

export function isDodoConfigured(): boolean {
  return Boolean(process.env["DODO_API_KEY"] && process.env["DODO_PRODUCT_ID"]);
}

export function getDodoClient(): DodoPayments {
  if (!client) {
    const bearerToken = process.env["DODO_API_KEY"];
    if (!bearerToken) {
      throw new Error("DODO_API_KEY must be set to use Dodo Payments");
    }
    const environment = process.env["DODO_ENVIRONMENT"] === "live_mode" ? "live_mode" : "test_mode";
    client = new DodoPayments({ bearerToken, environment });
  }
  return client;
}

let webhook: Webhook | null = null;

export function getDodoWebhook(): Webhook {
  if (!webhook) {
    const secret = process.env["DODO_WEBHOOK_SECRET"];
    if (!secret) {
      throw new Error("DODO_WEBHOOK_SECRET must be set to verify Dodo webhooks");
    }
    webhook = new Webhook(secret);
  }
  return webhook;
}
