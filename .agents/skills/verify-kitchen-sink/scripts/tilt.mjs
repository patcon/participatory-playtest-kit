// Sets the orientation a page's browser reports, over CDP: node tilt.mjs <browser ws url> <page url> <beta> <gamma>
// The page then gets real `deviceorientation` events. The browser drops the override with the connection, so
// this prints "held" and stays, as a hand would, until it's killed or the browser closes. Run through `control.sh tilt`.
const [browser, page, beta, gamma] = process.argv.slice(2);
const socket = new WebSocket(browser);
const waiting = new Map();
let last = 0;

function fail(message) {
  console.error(`tilt: ${message}`);
  process.exit(1);
}

function send(method, params = {}, sessionId) {
  last += 1;
  const id = last;
  socket.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((resolve) => {
    waiting.set(id, resolve);
  });
}

const patience = setTimeout(() => fail("no answer from the browser in 10 s"), 10_000);
socket.addEventListener("close", () => process.exit(0));
socket.addEventListener("error", () => fail("can't reach the browser"));
socket.addEventListener("message", ({ data }) => {
  const { id, result, error } = JSON.parse(data);
  if (error) {
    fail(error.message);
  }
  waiting.get(id)?.(result);
});
async function hold() {
  const { targetInfos } = await send("Target.getTargets");
  const target = targetInfos.find(({ type, url }) => type === "page" && url === page);
  if (!target) {
    fail(`no page at ${page}`);
  }
  const { sessionId } = await send("Target.attachToTarget", {
    targetId: target.targetId,
    flatten: true,
  });
  await send(
    "DeviceOrientation.setDeviceOrientationOverride",
    { alpha: 0, beta: Number(beta), gamma: Number(gamma) },
    sessionId,
  );
  clearTimeout(patience);
  process.stdout.write("held\n");
}

socket.addEventListener("open", () => void hold());
