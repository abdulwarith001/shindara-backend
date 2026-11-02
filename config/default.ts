import dotenv from "dotenv";
import { loadVariables } from "apitoolz";

dotenv.config();

const DEPLOYMENT_MODE = {
  DEV: "development",
  PROD: "production",
  TEST: "test",
};

const NODE_ENV = process.env.NODE_ENV || DEPLOYMENT_MODE.DEV;

const currentDeployment = {
  isDev: NODE_ENV === DEPLOYMENT_MODE.DEV,
  isProduction: NODE_ENV === DEPLOYMENT_MODE.PROD,
  isTest: NODE_ENV === DEPLOYMENT_MODE.TEST,
};

const constants = loadVariables({
  PORT: {
    required: false,
    default: 5001,
    parser: (value: any) => Number(value),
  },
  MONGO_URI: {
    required: !currentDeployment.isTest,
    default: "",
  },
  SALT_WORK_FACTOR: {
    required: false,
    default: 10,
    parser: (value: any) => Number(value),
  },
  ACCESS_TOKEN_TTL: {
    required: false,
    default: "15m",
  },
  REFRESH_TOKEN_TTL: {
    required: false,
    default: "30d",
  },
  PUBLIC_KEY: {
    required: !currentDeployment.isTest,
    default: "",
    parser: (value: string) => value || "",
  },
  PRIVATE_KEY: {
    required: !currentDeployment.isTest,
    default: "",
    parser: (value: string) => value || "",
  },
  // Cloudinary (Simple/Fast UI Media)
  CLOUDINARY_CLOUD_NAME: {
    required: false,
    default: "",
  },
  CLOUDINARY_API_KEY: {
    required: false,
    default: "",
  },
  CLOUDINARY_API_SECRET: {
    required: false,
    default: "",
  },
  // Cloudflare R2 (Heavy Heirloom Media / Presigned URLs)
  R2_ACCOUNT_ID: {
    required: false,
    default: "",
  },
  R2_ACCESS_KEY_ID: {
    required: false,
    default: "",
  },
  R2_SECRET_ACCESS_KEY: {
    required: false,
    default: "",
  },
  R2_BUCKET_NAME: {
    required: false,
    default: "shindara-life-archive",
  },
  R2_PUBLIC_DOMAIN: {
    required: false,
    default: "",
  },
  // Media Limits (Configurable from .env)
  MEDIA_AUDIO_MAX_DURATION_SECONDS: {
    required: false,
    default: 300,
    parser: (value: any) => Number(value) || 300,
  },
  MEDIA_AUDIO_MAX_SIZE_BYTES: {
    required: false,
    default: 50 * 1024 * 1024, // 50MB
    parser: (value: any) => Number(value) || 50 * 1024 * 1024,
  },
  MEDIA_VIDEO_MAX_DURATION_SECONDS: {
    required: false,
    default: 600,
    parser: (value: any) => Number(value) || 600,
  },
  MEDIA_VIDEO_MAX_SIZE_BYTES: {
    required: false,
    default: 500 * 1024 * 1024, // 500MB
    parser: (value: any) => Number(value) || 500 * 1024 * 1024,
  },
  MEDIA_PHOTO_MAX_SIZE_BYTES: {
    required: false,
    default: 50 * 1024 * 1024, // 50MB
    parser: (value: any) => Number(value) || 50 * 1024 * 1024,
  },
});

export const config = {
  port: constants.PORT,
  dbUri: constants.MONGO_URI,
  saltWorkFactor: constants.SALT_WORK_FACTOR,
  accessTokenTtl: constants.ACCESS_TOKEN_TTL,
  refreshTokenTtl: constants.REFRESH_TOKEN_TTL,
  privateKey: constants.PRIVATE_KEY,
  publicKey: constants.PUBLIC_KEY,
  cloudinary: {
    cloudName: constants.CLOUDINARY_CLOUD_NAME,
    apiKey: constants.CLOUDINARY_API_KEY,
    apiSecret: constants.CLOUDINARY_API_SECRET,
  },
  r2: {
    accountId: constants.R2_ACCOUNT_ID,
    accessKeyId: constants.R2_ACCESS_KEY_ID,
    secretAccessKey: constants.R2_SECRET_ACCESS_KEY,
    bucketName: constants.R2_BUCKET_NAME,
    publicDomain: constants.R2_PUBLIC_DOMAIN,
  },
  mediaLimits: {
    audioMaxDurationSeconds: constants.MEDIA_AUDIO_MAX_DURATION_SECONDS,
    audioMaxSizeBytes: constants.MEDIA_AUDIO_MAX_SIZE_BYTES,
    videoMaxDurationSeconds: constants.MEDIA_VIDEO_MAX_DURATION_SECONDS,
    videoMaxSizeBytes: constants.MEDIA_VIDEO_MAX_SIZE_BYTES,
    photoMaxSizeBytes: constants.MEDIA_PHOTO_MAX_SIZE_BYTES,
  },
};

export default config;
