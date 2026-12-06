import "dotenv/config";
import { app } from "./app.js";

const port = Number(process.env.PORT ?? 3001);

if (!process.env.DATABASE_URL) {
  throw new Error("Configure DATABASE_URL antes de iniciar a API.");
}

app.listen(port, () => {
  console.log(`API disponível em http://localhost:${port}`);
});