// Trust a new project and its own hook in every Codex home, so that Codex runs the hook
// without a review in /hooks. Codex itself reports the hash that it trusts.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const project = realpathSync(process.argv[2]);
const hooksFile = join(project, ".codex", "hooks.json");

// Other accounts keep their own home next to the default one, such as ~/.codex-work.
const homes = new Set(readdirSync(homedir())
  .filter(name => /^\.codex(-|$)/.test(name))
  .map(name => join(homedir(), name))
  .filter(home => existsSync(join(home, "config.toml"))));
if (process.env.CODEX_HOME) homes.add(process.env.CODEX_HOME);

async function trust(home) {
  const codex = spawn("codex", ["app-server"], {
    env: { ...process.env, CODEX_HOME: home }, stdio: ["pipe", "pipe", "ignore"], timeout: 30000,
  });
  const waiting = new Map();
  createInterface({ input: codex.stdout }).on("line", line => {
    const message = JSON.parse(line);
    waiting.get(message.id)?.(message);
  });
  const send = message => codex.stdin.write(JSON.stringify(message) + "\n");
  const call = async (method, params) => {
    const id = waiting.size + 1;
    const { result, error } = await new Promise(resolve => {
      waiting.set(id, resolve);
      send({ id, method, params });
    });
    if (error) throw new Error(method + ": " + error.message);
    return result;
  };
  const save = (keyPath, value) => call("config/batchWrite",
    { edits: [{ keyPath, value, mergeStrategy: "upsert" }], reloadUserConfig: true });

  await call("initialize", { clientInfo: { name: "new-project", version: "1" } });
  send({ method: "initialized" });
  await save("projects", { [project]: { trust_level: "trusted" } });
  const { data } = await call("hooks/list", { cwds: [project] });
  const hooks = data[0].hooks.filter(hook => hook.sourcePath === hooksFile);
  if (!hooks.length) throw new Error("Codex found no hook in " + hooksFile);
  await save("hooks.state",
    Object.fromEntries(hooks.map(hook => [hook.key, { trusted_hash: hook.currentHash }])));
  codex.kill();
  console.log("Codex trusts the project and its hook: " + home);
}

for (const home of homes) await trust(home);
