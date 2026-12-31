import { app } from "./app.js";
import { ensureConfiguredAdmins } from "./admin.js";
await ensureConfiguredAdmins();
const port = Number(process.env.PORT || 3000);

app.listen(port, "0.0.0.0", () => {
  console.log(`TaskFlow running on port ${port}`);
});

