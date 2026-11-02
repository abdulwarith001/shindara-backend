import config from "../config/default";
import connect from "./shared/utils/connect";
import logger from "./shared/utils/logger";
import createServer from "./shared/utils/server";
import errorHandler from "./shared/middlewares/errorHandler";

const port = config.port;
const app = createServer();

// Global central error handler
app.use(errorHandler);

app.listen(port, async () => {
  await connect();
  logger.info(`⚡ Shindara Life Archive API is running at http://localhost:${port}`);
  logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
});

export default app;

