const REQUIRED_ENV_VARS = [
  "EVAL_BASE_URL",
  "EVAL_EMAIL",
  "EVAL_NAME",
  "EVAL_ROLL_NO",
  "EVAL_ACCESS_CODE",
  "EVAL_CLIENT_ID",
  "EVAL_CLIENT_SECRET"
];

function getMissingEnvVars() {
  return REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
}

function getEvaluationConfig() {
  const missing = getMissingEnvVars();

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }

  return {
    baseUrl: process.env.EVAL_BASE_URL,
    email: process.env.EVAL_EMAIL,
    name: process.env.EVAL_NAME,
    rollNo: process.env.EVAL_ROLL_NO,
    accessCode: process.env.EVAL_ACCESS_CODE,
    clientId: process.env.EVAL_CLIENT_ID,
    clientSecret: process.env.EVAL_CLIENT_SECRET
  };
}

module.exports = {
  getEvaluationConfig
};
