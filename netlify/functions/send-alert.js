const { GoogleAuth } = require("google-auth-library");

const PROJECT_ID = "smart-home-security-a0de3";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { token, alertType, message } = body;

    if (!token) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "FCM device token is required" }),
      };
    }

    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

    const auth = new GoogleAuth({
      credentials: {
        client_email: serviceAccount.client_email,
        private_key: serviceAccount.private_key,
      },
      scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
    });

    const client = await auth.getClient();
    const accessTokenResponse = await client.getAccessToken();
    const accessToken = accessTokenResponse.token;

    const titles = {
      gaz: "⚠️ Alerte : fuite de gaz",
      vanne: "🔒 Vanne fermée automatiquement",
      fuite: "💧 Alerte : fuite d'eau",
    };
    const title = titles[alertType] || "💧 Alerte : fuite d'eau";

    const fcmPayload = {
      message: {
        token,
        notification: {
          title,
          body: message || "Une situation dangereuse a été détectée par l'ESP32.",
        },
        android: {
          priority: "high",
          notification: {
            sound: "default",
            channel_id: "default",
          },
        },
      },
    };

    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${PROJECT_ID}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(fcmPayload),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: "FCM error", details: data }),
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, fcmResponse: data }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
};