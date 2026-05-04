const { getEvaluationConfig } = require("./config");

let tokenCache = {
  accessToken: null,
  expiresAt: 0
};

function isTokenValid() {
  return (
    typeof tokenCache.accessToken === "string" &&
    tokenCache.accessToken.length > 0 &&
    Date.now() < tokenCache.expiresAt
  );
}

async function requestNewToken() {
  const config = getEvaluationConfig();
  const response = await fetch(`${config.baseUrl}/auth`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email: config.email,
      name: config.name,
      rollNo: config.rollNo,
      accessCode: config.accessCode,
      clientID: config.clientId,
      clientSecret: config.clientSecret
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Token request failed with status ${response.status}: ${errorText}`
    );
  }

  const body = await response.json();
  const accessToken = body.access_token;
  const expiresInSeconds = Number(body.expires_in);

  if (!accessToken || !Number.isFinite(expiresInSeconds)) {
    throw new Error("Token response did not contain access_token and expires_in");
  }

  tokenCache = {
    accessToken,
    expiresAt: Date.now() + Math.max(expiresInSeconds - 30, 1) * 1000
  };

  return tokenCache.accessToken;
}

async function getAccessToken() {
  if (isTokenValid()) {
    return tokenCache.accessToken;
  }

  return requestNewToken();
}

function resetTokenCache() {
  tokenCache = {
    accessToken: null,
    expiresAt: 0
  };
}

module.exports = {
  getAccessToken,
  resetTokenCache
};
