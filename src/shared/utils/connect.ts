import mongoose from "mongoose";
import config from "../../../config/default";
import logger from "./logger";

async function connect() {
  const dbUri = config.dbUri;

  try {
    await mongoose.connect(dbUri);
    logger.info("Connected to MongoDB database");
  } catch (error) {
    logger.error(error as Error, "Could not connect to MongoDB database");
    process.exit(1);
  }
}

export default connect;

