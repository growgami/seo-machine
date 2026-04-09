import { createNanoclawApp } from "./app";
import { env } from "./env";

const app = createNanoclawApp();
app.listen(Number(env.PORT));

console.log(
  `🦀 Nanoclaw is running at ${app.server?.hostname}:${app.server?.port}`,
);
console.log(`   Backend: ${env.LCM_BACKEND_URL}`);

export { app };
