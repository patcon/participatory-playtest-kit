import { Agent } from "agents";
import type { Connection, WSMessage } from "agents";
import { Stored } from "./sleep-report.ts";
import type { Report } from "./sleep-report.ts";

/**
 * Experiment 2: writes assignment + phoneSeen through each storage option and
 * formFactor through connection.setState, then reports what is still there.
 * tests/sleep.test.ts evicts it in between.
 */
export class SleepProbe extends Agent<Cloudflare.Env, Stored> {
  override initialState: Stored = null;
  readonly #boot = crypto.randomUUID();
  #field: Stored = null;

  override shouldSendProtocolMessages(): boolean {
    return false;
  }

  override onStart(): void {
    this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS probe (k TEXT PRIMARY KEY, v TEXT)");
  }

  override onMessage(connection: Connection<{ formFactor: string }>, raw: WSMessage): void {
    const sql = this.ctx.storage.sql;
    if (raw === "write") {
      const value: Stored = { assignment: "swapped", phoneSeen: true };
      this.#field = value;
      this.setState(value);
      this.ctx.storage.kv.put("stored", value);
      sql.exec("INSERT OR REPLACE INTO probe (k, v) VALUES ('stored', ?)", JSON.stringify(value));
      connection.setState({ formFactor: "phone" });
    }
    const row = sql.exec<{ v: string }>("SELECT v FROM probe WHERE k = 'stored'").toArray()[0];
    const report: Report = {
      boot: this.#boot,
      "instance field": this.#field,
      "Agent setState": this.state,
      "ctx.storage.kv": Stored.parse(this.ctx.storage.kv.get("stored") ?? null),
      "ctx.storage.sql": row ? Stored.parse(JSON.parse(row.v)) : null,
      "connection.setState": [...this.getConnections<{ formFactor: string }>()].map(
        (c) => c.state?.formFactor ?? null,
      ),
    };
    connection.send(JSON.stringify(report));
  }
}
